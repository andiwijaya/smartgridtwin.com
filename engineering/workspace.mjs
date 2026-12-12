import {display} from '../locales/display.mjs';
import {assetId} from './project-model.mjs';
import {el, saveFile} from './engineering-ui.mjs';
import {importProject, newProject, projectFileText} from './project-files.mjs';
import {listProjects, openProject, saveProject} from './project-storage.mjs';
import {setupProjectEditor} from './project-editor.mjs';

const root = document.querySelector('[data-workspace]');
const get = id => document.getElementById(id);
const status = get('workspace-status');
const projectPath = id => `/workspace/arunika/#${id}`;

async function renderProjects() {
  try {
    const projects = await listProjects();
    const nodes = projects.map(item => {
      const row = el('li');
      const link = el('a', item.name);
      link.href = projectPath(item.id);
      row.append(link, el('small', `${item.revisionCount} revisi`));
      return row;
    });
    get('project-list').replaceChildren(...(nodes.length ? nodes : [el('li', 'Belum ada proyek di perangkat ini.')]));
  } catch (error) {
    status.textContent = `Daftar proyek tidak dapat dibaca. ${display(error.message)}`;
  }
}

async function launch(project) {
  try {
    await saveProject(project, null);
    location.assign(projectPath(project.id));
  } catch (error) {
    const name = `${project.id}.json`;
    status.textContent = `Penyimpanan gagal. ${display(error.message)} `;
    const backup = el('button', 'Unduh proyek JSON');
    backup.type = 'button';
    backup.addEventListener('click', () => saveFile(name, projectFileText(project), 'application/json'));
    status.append(backup);
  }
}

if (root.dataset.workspace === 'launcher') {
  const controls = get('launcher-controls');
  get('new-project').addEventListener('submit', async event => {
    event.preventDefault();
    controls.disabled = true;
    const name = get('new-name').value;
    try {
      await launch(await newProject(name));
    } catch (error) {
      status.textContent = display(error.message);
    } finally {
      controls.disabled = false;
    }
  });
  get('import-project').addEventListener('change', async event => {
    const file = event.currentTarget.files[0];
    if (!file) return;
    controls.disabled = true;
    status.textContent = 'Memeriksa revisi dan integritas paket atau bukti proyek…';
    try {
      if (file.size > 20_000_000) throw new RangeError('Berkas proyek melebihi batas 20 MB.');
      await launch(await importProject(await file.text()));
    } catch (error) {
      status.textContent = `Impor gagal. ${display(error.message)}`;
    } finally {
      controls.disabled = false;
      get('import-project').value = '';
    }
  });
  controls.disabled = false;
  await renderProjects();
} else {
  window.addEventListener('hashchange', () => location.reload());
  try {
    const id = assetId(location.hash.slice(1));
    const project = await openProject(id);
    if (!project) throw new RangeError('Proyek ini belum ada di perangkat. Buka proyek dari berkas atau duplikat Arunika.');
    setupProjectEditor(project, root.dataset.build);
  } catch (error) {
    status.textContent = display(error.message);
  }
}
