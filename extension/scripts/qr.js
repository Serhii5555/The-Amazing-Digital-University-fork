(() => {
  'use strict';

  // QR encoder for the NBU payment QR code (byte mode, error correction level L,
  // versions 1 to 15). It lives in the page on purpose: the payload carries a student's
  // IBAN and payment purpose, so it must never be sent to an image service.
  // Structure follows ISO/IEC 18004; comments name the spec clauses the code depends on.

  // ---------------------------------------------------------------------------
  // GF(256) arithmetic, primitive polynomial 0x11D (spec 8.5.2)
  // ---------------------------------------------------------------------------
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let power = 1;
  for (let index = 0; index < 255; index += 1) {
    EXP[index] = power;
    LOG[power] = index;
    power <<= 1;
    if (power & 0x100) power ^= 0x11d;
  }
  for (let index = 255; index < 512; index += 1) EXP[index] = EXP[index - 255];

  const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  // Reed-Solomon generator without its leading term, as the remainder loop expects
  const rsDivisor = (degree) => {
    const result = new Uint8Array(degree);
    result[degree - 1] = 1;
    let root = 1;
    for (let index = 0; index < degree; index += 1) {
      for (let term = 0; term < degree; term += 1) {
        result[term] = gfMul(result[term], root);
        if (term + 1 < degree) result[term] ^= result[term + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  };

  const rsRemainder = (data, divisor) => {
    const result = new Uint8Array(divisor.length);
    data.forEach((byte) => {
      const factor = byte ^ result[0];
      result.copyWithin(0, 1);
      result[result.length - 1] = 0;
      for (let index = 0; index < divisor.length; index += 1) result[index] ^= gfMul(divisor[index], factor);
    });
    return result;
  };

  // ---------------------------------------------------------------------------
  // Level L block structure per version (spec Table 9): [ec codewords per block, blocks, data codewords]
  // ---------------------------------------------------------------------------
  const EC_BLOCKS = [
    [7, [1, 19]],
    [10, [1, 34]],
    [15, [1, 55]],
    [20, [1, 80]],
    [26, [1, 108]],
    [18, [2, 68]],
    [20, [2, 78]],
    [24, [2, 97]],
    [30, [2, 116]],
    [18, [2, 68], [2, 69]],
    [20, [4, 81]],
    [24, [2, 92], [2, 93]],
    [26, [4, 107]],
    [30, [3, 115], [1, 116]],
    [22, [5, 87], [1, 88]]
  ];

  // Alignment pattern centres per version (spec Table E.1)
  const ALIGNMENT = [
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70]
  ];

  const MAX_VERSION = EC_BLOCKS.length;

  const dataCodewords = (version) => EC_BLOCKS[version - 1]
    .slice(1)
    .reduce((sum, [blocks, perBlock]) => sum + blocks * perBlock, 0);

  const byteCapacity = (version) => Math.floor((dataCodewords(version) * 8 - 4 - (version < 10 ? 8 : 16)) / 8);

  const utf8Bytes = (text) => {
    const bytes = [];
    for (const char of text) {
      const code = char.codePointAt(0);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
    return bytes;
  };

  const encodeData = (bytes, version) => {
    const bits = [];
    const push = (value, length) => {
      for (let index = length - 1; index >= 0; index -= 1) bits.push((value >>> index) & 1);
    };
    push(0b0100, 4); // byte mode
    push(bytes.length, version < 10 ? 8 : 16);
    bytes.forEach((byte) => push(byte, 8));

    const capacity = dataCodewords(version) * 8;
    push(0, Math.min(4, capacity - bits.length)); // terminator
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let index = 0; index < bits.length; index += 8) {
      let byte = 0;
      for (let offset = 0; offset < 8; offset += 1) byte = (byte << 1) | bits[index + offset];
      codewords.push(byte);
    }
    for (let pad = 0; codewords.length < dataCodewords(version); pad += 1) codewords.push(pad % 2 ? 0x11 : 0xec);
    return codewords;
  };

  // Blocks are split, each gets its own error correction block, then both are interleaved
  const interleave = (codewords, version) => {
    const [ecLength, ...groups] = EC_BLOCKS[version - 1];
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    groups.forEach(([count, perBlock]) => {
      for (let block = 0; block < count; block += 1) {
        const chunk = codewords.slice(offset, offset + perBlock);
        offset += perBlock;
        dataBlocks.push(chunk);
        ecBlocks.push(rsRemainder(chunk, rsDivisor(ecLength)));
      }
    });

    const result = [];
    const longest = Math.max(...dataBlocks.map((block) => block.length));
    for (let index = 0; index < longest; index += 1) {
      dataBlocks.forEach((block) => {
        if (index < block.length) result.push(block[index]);
      });
    }
    for (let index = 0; index < ecLength; index += 1) {
      ecBlocks.forEach((block) => result.push(block[index]));
    }
    return result;
  };

  // ---------------------------------------------------------------------------
  // Symbol construction (spec 7.7-7.10)
  // ---------------------------------------------------------------------------
  const buildSymbol = (version, codewords, mask) => {
    const size = version * 4 + 17;
    const modules = new Uint8Array(size * size);
    const reserved = new Uint8Array(size * size);
    const put = (row, col, dark) => {
      modules[row * size + col] = dark ? 1 : 0;
      reserved[row * size + col] = 1;
    };
    const bitOf = (value, index) => ((value >>> index) & 1) !== 0;

    const drawFinder = (row, col) => {
      for (let offsetRow = -1; offsetRow <= 7; offsetRow += 1) {
        for (let offsetCol = -1; offsetCol <= 7; offsetCol += 1) {
          const targetRow = row + offsetRow;
          const targetCol = col + offsetCol;
          if (targetRow < 0 || targetRow >= size || targetCol < 0 || targetCol >= size) continue;
          const inPattern = offsetRow >= 0 && offsetRow <= 6 && offsetCol >= 0 && offsetCol <= 6;
          const edge = inPattern && (offsetRow === 0 || offsetRow === 6 || offsetCol === 0 || offsetCol === 6);
          const core = offsetRow >= 2 && offsetRow <= 4 && offsetCol >= 2 && offsetCol <= 4;
          put(targetRow, targetCol, edge || core);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns: alternating modules in row and column 6
    for (let index = 8; index < size - 8; index += 1) {
      if (!reserved[6 * size + index]) put(6, index, index % 2 === 0);
      if (!reserved[index * size + 6]) put(index, 6, index % 2 === 0);
    }

    const centres = ALIGNMENT[version - 1];
    centres.forEach((row) => centres.forEach((col) => {
      const clash = (row === 6 && col === 6)
        || (row === 6 && col === size - 7)
        || (row === size - 7 && col === 6);
      if (clash) return;
      for (let offsetRow = -2; offsetRow <= 2; offsetRow += 1) {
        for (let offsetCol = -2; offsetCol <= 2; offsetCol += 1) {
          put(row + offsetRow, col + offsetCol, Math.max(Math.abs(offsetRow), Math.abs(offsetCol)) !== 1);
        }
      }
    }));

    // Reserve the format areas: around the top-left finder and along the other two edges
    for (let index = 0; index <= 8; index += 1) {
      if (index === 6) continue; // column and row 6 carry the timing patterns
      if (!reserved[8 * size + index]) put(8, index, false);
      if (!reserved[index * size + 8]) put(index, 8, false);
    }
    for (let index = 0; index < 7; index += 1) put(size - 1 - index, 8, false);
    for (let index = 0; index < 8; index += 1) put(8, size - 1 - index, false);
    put(size - 8, 8, true); // the always-dark module

    const versionInfo = (() => {
      if (version < 7) return 0;
      let remainder = version;
      for (let index = 0; index < 12; index += 1) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
      return (version << 12) | remainder;
    })();
    if (version >= 7) {
      for (let index = 0; index < 18; index += 1) {
        const dark = bitOf(versionInfo, index);
        const near = size - 11 + (index % 3);
        const far = Math.floor(index / 3);
        put(far, near, dark); // top right block
        put(near, far, dark); // bottom left block
      }
    }

    // Data placement: two columns at a time, zigzag from the bottom right, skipping column 6
    let bitIndex = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vertical = 0; vertical < size; vertical += 1) {
        for (let pair = 0; pair < 2; pair += 1) {
          const col = right - pair;
          const upward = ((right + 1) & 2) === 0;
          const row = upward ? size - 1 - vertical : vertical;
          if (reserved[row * size + col]) continue;
          if (bitIndex < totalBits) {
            modules[row * size + col] = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
            bitIndex += 1;
          }
        }
      }
    }

    // Masking (spec 7.8), data modules only
    const maskFunction = [
      (row, col) => (row + col) % 2 === 0,
      (row) => row % 2 === 0,
      (row, col) => col % 3 === 0,
      (row, col) => (row + col) % 3 === 0,
      (row, col) => (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0,
      (row, col) => ((row * col) % 2) + ((row * col) % 3) === 0,
      (row, col) => (((row * col) % 2) + ((row * col) % 3)) % 2 === 0,
      (row, col) => (((row + col) % 2) + ((row * col) % 3)) % 2 === 0
    ][mask];
    const masked = modules.slice();
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const at = row * size + col;
        if (!reserved[at] && maskFunction(row, col)) masked[at] ^= 1;
      }
    }

    // Format information: level L (01), three mask bits, BCH(15,5) and the fixed XOR
    const formatData = (1 << 3) | mask;
    let formatRemainder = formatData;
    for (let index = 0; index < 10; index += 1) formatRemainder = (formatRemainder << 1) ^ ((formatRemainder >>> 9) * 0x537);
    const formatBits = ((formatData << 10) | formatRemainder) ^ 0x5412;

    for (let index = 0; index <= 5; index += 1) masked[index * size + 8] = bitOf(formatBits, index) ? 1 : 0;
    masked[7 * size + 8] = bitOf(formatBits, 6) ? 1 : 0;
    masked[8 * size + 8] = bitOf(formatBits, 7) ? 1 : 0;
    masked[8 * size + 7] = bitOf(formatBits, 8) ? 1 : 0;
    for (let index = 9; index < 15; index += 1) masked[8 * size + (14 - index)] = bitOf(formatBits, index) ? 1 : 0;
    for (let index = 0; index < 8; index += 1) masked[8 * size + (size - 1 - index)] = bitOf(formatBits, index) ? 1 : 0;
    for (let index = 8; index < 15; index += 1) masked[(size - 15 + index) * size + 8] = bitOf(formatBits, index) ? 1 : 0;
    masked[(size - 8) * size + 8] = 1;

    return { size, modules: masked };
  };

  // Penalty rules 1-4 (spec 7.8.3): pick the mask that scores lowest
  const penalty = ({ size, modules }) => {
    const at = (row, col) => modules[row * size + col] === 1;
    let score = 0;

    const runScore = (length) => (length >= 5 ? 3 + (length - 5) : 0);

    for (let row = 0; row < size; row += 1) {
      let run = 1;
      for (let col = 1; col < size; col += 1) {
        if (at(row, col) === at(row, col - 1)) run += 1;
        else {
          score += runScore(run);
          run = 1;
        }
      }
      score += runScore(run);
    }
    for (let col = 0; col < size; col += 1) {
      let run = 1;
      for (let row = 1; row < size; row += 1) {
        if (at(row, col) === at(row - 1, col)) run += 1;
        else {
          score += runScore(run);
          run = 1;
        }
      }
      score += runScore(run);
    }

    for (let row = 0; row < size - 1; row += 1) {
      for (let col = 0; col < size - 1; col += 1) {
        const colour = at(row, col);
        if (colour === at(row, col + 1) && colour === at(row + 1, col) && colour === at(row + 1, col + 1)) score += 3;
      }
    }

    const finderLike = (cells) => {
      // The 4 light modules may fall outside the symbol: the quiet zone counts as light
      const padded = [false, false, false, false, ...cells, false, false, false, false];
      const patterns = ['10111010000', '00001011101'];
      let hits = 0;
      for (let start = 0; start + 11 <= padded.length; start += 1) {
        patterns.forEach((pattern) => {
          let match = true;
          for (let offset = 0; offset < 11; offset += 1) {
            if (padded[start + offset] !== (pattern[offset] === '1')) {
              match = false;
              break;
            }
          }
          if (match) hits += 1;
        });
      }
      return hits * 40;
    };
    for (let row = 0; row < size; row += 1) {
      const cells = [];
      for (let col = 0; col < size; col += 1) cells.push(at(row, col));
      score += finderLike(cells);
    }
    for (let col = 0; col < size; col += 1) {
      const cells = [];
      for (let row = 0; row < size; row += 1) cells.push(at(row, col));
      score += finderLike(cells);
    }

    let dark = 0;
    for (let index = 0; index < modules.length; index += 1) dark += modules[index];
    const imbalance = Math.ceil(Math.abs(dark * 20 - modules.length * 10) / modules.length) - 1;
    score += imbalance * 10;

    return score;
  };

  const encode = (text) => {
    const bytes = utf8Bytes(String(text || ''));
    let version = 1;
    while (version <= MAX_VERSION && byteCapacity(version) < bytes.length) version += 1;
    if (version > MAX_VERSION) return null;

    const codewords = interleave(encodeData(bytes, version), version);
    let best = null;
    for (let mask = 0; mask < 8; mask += 1) {
      const candidate = buildSymbol(version, codewords, mask);
      const score = penalty(candidate);
      if (!best || score < best.score) best = { ...candidate, version, score };
    }
    return best;
  };

  // Longest payload the encoder can carry, so callers can trim before asking
  const capacity = () => byteCapacity(MAX_VERSION);

  window.__ZTU_QR__ = { encode, capacity, maxVersion: MAX_VERSION };
})();
