import load_mujoco from '../dist/mujoco_wasm.js';
import { downloadExampleScenesFolder } from './mujocoUtils.js';

const mujoco = await load_mujoco();

const workingPath = '/working';
const fs = mujoco.FS;
const workingInfo = fs.analyzePath(workingPath);
if (!workingInfo.exists) {
  fs.mkdir(workingPath);
  fs.mount(mujoco.MEMFS, { root: '.' }, workingPath);
}

await downloadExampleScenesFolder(mujoco);

const SCENES = [
  { label: 'Humanoid', file: 'humanoid.xml' },
  { label: 'Shadow Hand', file: 'shadow_hand/scene_right.xml' },
  { label: 'Mug', file: 'mug.xml' },
];

const simulations = SCENES.map(({ label, file }) => {
  const modelPath = `${workingPath}/${file}`;
  const model = new mujoco.Model(modelPath);
  const state = new mujoco.State(model);
  const simulation = new mujoco.Simulation(model, state);
  simulation.forward();

  return {
    label,
    file,
    model,
    state,
    simulation,
    accumulator: 0.0,
  };
});

const infoPanel = document.createElement('section');
infoPanel.id = 'multi-model-prototype';
infoPanel.style.position = 'absolute';
infoPanel.style.top = '1.5rem';
infoPanel.style.left = '1.5rem';
infoPanel.style.padding = '1rem';
infoPanel.style.background = 'rgba(0, 0, 0, 0.7)';
infoPanel.style.color = '#fff';
infoPanel.style.fontFamily = 'system-ui, sans-serif';
infoPanel.style.maxWidth = '22rem';
infoPanel.style.borderRadius = '0.5rem';
infoPanel.style.backdropFilter = 'blur(4px)';
infoPanel.style.pointerEvents = 'none';
infoPanel.innerHTML = `
  <h2 style="margin: 0 0 0.75rem 0; font-size: 1.1rem; font-weight: 600;">Multi-model prototype</h2>
  <p style="margin: 0 0 1rem 0; font-size: 0.85rem; line-height: 1.2; color: rgba(255, 255, 255, 0.75);">
    Three MuJoCo models are loaded simultaneously. Each panel below updates the first few joint
    positions as they advance on the same animation frame.
  </p>
`;

document.body.appendChild(infoPanel);

const entries = simulations.map((sim) => {
  const wrapper = document.createElement('div');
  wrapper.style.display = 'flex';
  wrapper.style.flexDirection = 'column';
  wrapper.style.gap = '0.25rem';
  wrapper.style.padding = '0.5rem 0';
  wrapper.style.borderTop = '1px solid rgba(255, 255, 255, 0.12)';

  const title = document.createElement('div');
  title.style.display = 'flex';
  title.style.justifyContent = 'space-between';
  title.style.fontSize = '0.9rem';
  title.style.fontWeight = '600';
  title.innerHTML = `<span>${sim.label}</span><span style="font-size: 0.75rem; font-weight: 400; opacity: 0.7;">${sim.file}</span>`;

  const stats = document.createElement('div');
  stats.style.fontFamily = '"Roboto Mono", "SFMono-Regular", Consolas, monospace';
  stats.style.fontSize = '0.75rem';
  stats.style.opacity = '0.9';

  wrapper.appendChild(title);
  wrapper.appendChild(stats);
  infoPanel.appendChild(wrapper);

  return stats;
});

function formatArray(values) {
  return values.map((value) => value.toFixed(4)).join(', ');
}

function updateDisplay() {
  simulations.forEach((sim, index) => {
    const qpos = sim.state.qpos;
    const snippet = Array.from(qpos.slice(0, Math.min(4, qpos.length)));
    const timestep = sim.model.getOptions().timestep;
    entries[index].textContent = `t = ${sim.state.time.toFixed(3)}s, dt = ${timestep.toFixed(4)}s, qpos = [${formatArray(snippet)}]`;
  });
}

let lastTimestamp = performance.now();

function step(now) {
  const elapsed = Math.min(0.1, (now - lastTimestamp) / 1000);
  lastTimestamp = now;

  simulations.forEach((sim) => {
    sim.accumulator += elapsed;
    const timestep = sim.model.getOptions().timestep;
    while (sim.accumulator >= timestep) {
      sim.simulation.step();
      sim.accumulator -= timestep;
    }
  });

  updateDisplay();
  requestAnimationFrame(step);
}

updateDisplay();
requestAnimationFrame(step);

window.multiModelSimulations = simulations;
