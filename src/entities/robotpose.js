// Picks which stored pose each robot shows, with a short blend between actions. Looks only.
import { en } from '../core/state.js';
import { clamp, hyp, lerp } from '../core/util.js';
import { robots } from './models.js';

const mem = en.map(() => ({ key: '', from: 0, last: 0, mix: 0, born: 0, t: 0 }));
function robotPose(e, n, dt) {
  const r = robots[e.k],
    m = mem[e.i],
    A = r.look.attack;
  if (e.born > m.born) {
    m.key = '';
    m.t = e.i * 0.37;
  }
  m.born = e.born;
  m.t += dt;
  let clip = 'idle',
    p = (m.t * r.fps) / r.clips.idle[1],
    key = 'move';
  const held = e.inWell || e.pull > 0.9;
  if (held) {
    clip = key = 'fall';
    p = 0.5 + Math.sin(m.t * 9 + e.i) * 0.22;
  } else if (e.st === 'wind') {
    clip = 'attack';
    key = 'attack';
    p = lerp(A[0], A[1], clamp(1 - e.t / e.D.windUp, 0, 1));
  } else if (e.st === 'act') {
    clip = 'attack';
    key = 'attack';
    p = lerp(A[1], A[2], clamp(1 - e.t / (e.D.lungeTime || 0.12), 0, 1));
  } else if (e.st === 'rest') {
    clip = 'attack';
    key = 'rest';
    p = lerp(A[2], 1, clamp(1 - e.t / e.D.rest, 0, 1));
  } else if (hyp(e.vx, e.vz) > 0.5) {
    clip = key = 'run';
    p = (e.bob / 2.4 + e.i * 0.37) / r.look.stride;
  } else key = 'idle';
  const [from, count] = r.clips[clip],
    loop = clip === 'idle' || clip === 'run',
    f =
      from +
      (loop ? Math.floor((p - Math.floor(p)) * count) % count : Math.round(clamp(p, 0, 1) * (count - 1)));
  if (m.key !== key) {
    m.mix = m.key ? 1 : 0;
    m.from = m.last;
    m.key = key;
  }
  m.mix = Math.max(0, m.mix - dt / 0.12);
  m.last = f;
  r.anim.setXYZ(n, f, m.from, m.mix);
}

export { robotPose };
