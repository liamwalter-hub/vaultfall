// What has happened to a floor, painted once into its light map: burns, cracks, glass, papers and lettering.
// Each mark is [kind, ...where and how big] in data/moods.json. Metres, with degrees for turns.
import { TAU } from '../core/util.js';

// the same "random" numbers every time, so a room never changes between visits
function seeded(n) {
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
}
const rad = (deg) => (deg * Math.PI) / 180;

// a patch with a soft, uneven outline
function blot(g, r, rough, rand, steps = 11) {
  const at = Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * TAU,
      q = r * (1 - rough * rand());
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
  const half = (i) => {
    const [a, b] = [at[i % steps], at[(i + 1) % steps]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  g.beginPath();
  g.moveTo(...half(0));
  for (let i = 1; i <= steps; i++) g.quadraticCurveTo(...at[i % steps], ...half(i));
  g.fill();
}
const fade = (g, r, inner, outer) => {
  const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
  q.addColorStop(0, inner);
  q.addColorStop(1, outer);
  return q;
};
const line = (g, width, colour, ...points) => {
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.stroke();
};
const PAINT = '#ccd3d8a8',
  WARN = '#e0a530c0';

const KINDS = {
  // soot: many soft patches, thickest in the middle
  scorch(g, rand, r) {
    for (let i = 0; i < 22; i++) {
      const a = rand() * TAU,
        far = r * 0.7 * rand(),
        q = r * (0.25 + rand() * 0.4);
      g.save();
      g.translate(Math.cos(a) * far, Math.sin(a) * far);
      g.fillStyle = fade(g, q, '#06070970', '#06070900');
      g.fillRect(-q, -q, q * 2, q * 2);
      g.restore();
    }
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU,
        far = r * (0.5 + rand() * 0.7),
        s = 0.03 + rand() * 0.07;
      g.fillStyle = '#060709c0';
      g.fillRect(Math.cos(a) * far, Math.sin(a) * far, s, s);
    }
  },
  cracks(g, rand, r) {
    for (let i = 0; i < 7; i++) {
      let a = (i / 7) * TAU + rand() * 0.6,
        x = 0,
        y = 0,
        wide = 0.1;
      for (let k = 0; k < 6; k++) {
        const nx = x + (Math.cos(a) * r) / 6,
          ny = y + (Math.sin(a) * r) / 6;
        line(g, wide, '#050608e0', [x, y], [nx, ny]);
        line(g, wide * 0.4, '#aeb8c050', [x + 0.05, y + 0.06], [nx + 0.05, ny + 0.06]);
        [x, y] = [nx, ny];
        a += (rand() - 0.5) * 1.3;
        wide *= 0.82;
      }
    }
  },
  claws(g, rand, len, turn) {
    g.rotate(rad(turn));
    for (let i = -1.5; i < 2; i++) {
      const y = i * 0.34,
        from = -len / 2 + rand() * 0.4,
        to = len / 2 - rand() * 0.7;
      line(g, 0.13, '#050608e0', [from, y], [0, y + 0.12], [to, y]);
      line(g, 0.05, '#c3ccd480', [from, y + 0.09], [0, y + 0.21], [to, y + 0.09]);
    }
  },
  drag(g, rand, len, turn) {
    g.rotate(rad(turn));
    for (let i = 0; i < 7; i++) {
      const y = (i - 3) * 0.13,
        from = -len / 2 + rand() * 0.8,
        to = len / 2 - rand() * 1.4;
      line(g, 0.05 + rand() * 0.06, i % 2 ? '#0a0c0f90' : '#97a2ac40', [from, y], [to, y + 0.2]);
    }
  },
  puddle(g, rand, r) {
    g.fillStyle = '#0b1a24c0';
    blot(g, r, 0.4, rand);
    g.fillStyle = fade(g, r * 0.9, '#8fdcf080', '#3f8ba820');
    g.translate(-r * 0.12, -r * 0.14);
    blot(g, r * 0.62, 0.45, rand);
  },
  stain(g, rand, r) {
    g.fillStyle = fade(g, r, '#14100cb0', '#14100c20');
    blot(g, r, 0.3, rand);
  },
  glass(g, rand, r, n) {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU,
        far = r * Math.sqrt(rand()),
        s = 0.04 + rand() * 0.09;
      g.fillStyle = i % 3 ? '#cfeef8b0' : '#ffffffe0';
      g.save();
      g.translate(Math.cos(a) * far, Math.sin(a) * far);
      g.rotate(a * 5);
      g.beginPath();
      g.moveTo(-s, -s * 0.5);
      g.lineTo(s, 0);
      g.lineTo(-s * 0.3, s);
      g.fill();
      g.restore();
    }
  },
  paper(g, rand, r, n) {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU,
        far = r * Math.sqrt(rand());
      g.save();
      g.translate(Math.cos(a) * far, Math.sin(a) * far);
      g.rotate(rand() * TAU);
      g.fillStyle = '#05070a80';
      g.fillRect(-0.17, -0.22, 0.4, 0.52);
      g.fillStyle = i % 4 ? '#c9c5b8c8' : '#d8c890c8';
      g.fillRect(-0.2, -0.26, 0.4, 0.52);
      g.fillStyle = '#4a505870';
      for (let k = 0; k < 4; k++) g.fillRect(-0.14, -0.18 + k * 0.1, 0.16 + rand() * 0.12, 0.03);
      g.restore();
    }
  },
  text(g, rand, words, size, turn = 0) {
    g.rotate(rad(turn));
    g.font = `800 ${size}px Bahnschrift,Roboto,Arial,sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = PAINT;
    g.fillText(words, 0, 0);
    worn(g, rand, g.measureText(words).width, size);
  },
  arrow(g, rand, size) {
    g.fillStyle = PAINT;
    g.beginPath();
    for (const [x, y] of [
      [0, -1],
      [0.8, 0],
      [0.32, 0],
      [0.32, 0.9],
      [-0.32, 0.9],
      [-0.32, 0],
      [-0.8, 0],
    ])
      g.lineTo(x * size, y * size);
    g.fill();
    worn(g, rand, size * 1.6, size * 1.8);
  },
  cross(g, rand, size) {
    g.fillStyle = '#8fe8b8a0';
    g.fillRect(-size * 0.2, -size * 0.6, size * 0.4, size * 1.2);
    g.fillRect(-size * 0.6, -size * 0.2, size * 1.2, size * 0.4);
    worn(g, rand, size * 1.2, size * 1.2);
  },
  // a strip of yellow and black, across the room
  stripes(g, rand, w, d) {
    hazard(g, w, d);
    worn(g, rand, w, d);
  },
  // the same strip, down the side of a long room
  edge(g, rand, len) {
    g.rotate(Math.PI / 2);
    hazard(g, len, 0.4);
    worn(g, rand, len, 0.4);
  },
  frame(g, rand, w, d) {
    g.lineWidth = 0.16;
    g.strokeStyle = WARN;
    g.setLineDash([1.6, 0.5]);
    g.strokeRect(-w / 2, -d / 2, w, d);
    g.setLineDash([]);
  },
  ring(g, rand, r) {
    g.lineWidth = 0.2;
    g.strokeStyle = WARN;
    g.setLineDash([(r * TAU) / 24, (r * TAU) / 48]);
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 0.06;
    g.beginPath();
    g.arc(0, 0, r - 0.28, 0, TAU);
    g.stroke();
  },
};
function hazard(g, w, d) {
  g.save();
  g.beginPath();
  g.rect(-w / 2, -d / 2, w, d);
  g.clip();
  g.fillStyle = '#0a0c0ea0';
  g.fillRect(-w / 2, -d / 2, w, d);
  g.fillStyle = WARN;
  for (let x = -w / 2 - d; x < w / 2 + d; x += 0.9) {
    g.beginPath();
    g.moveTo(x, d / 2);
    g.lineTo(x + 0.45, d / 2);
    g.lineTo(x + 0.45 + d, -d / 2);
    g.lineTo(x + d, -d / 2);
    g.fill();
  }
  g.restore();
}
// paint that has been walked on for years
function worn(g, rand, w, d) {
  for (let i = 0; i < 9 * Math.sqrt(w * d); i++) {
    g.fillStyle = '#2a303860';
    g.save();
    g.translate((rand() - 0.5) * w, (rand() - 0.5) * d);
    g.rotate(rand() * TAU);
    g.fillRect(-0.12, -0.03, 0.1 + rand() * 0.3, 0.03 + rand() * 0.05);
    g.restore();
  }
}
const FLAT = ['text']; // these name something before their place

// g is scaled so that one unit is a metre, with the middle of the room at 0, 0
function paintMarks(g, marks) {
  marks.forEach((mark, i) => {
    const [kind, ...rest] = mark,
      rand = seeded(97 + i * 131),
      words = FLAT.includes(kind) ? [rest.shift()] : [],
      [x, z, ...how] = rest;
    g.save();
    g.translate(x, z);
    g.lineCap = g.lineJoin = 'round';
    KINDS[kind](g, rand, ...words, ...how);
    g.restore();
  });
}

export { paintMarks, seeded };
