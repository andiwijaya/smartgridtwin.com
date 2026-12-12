import {display} from '../locales/display.mjs';
export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = display(text);
  if (className) node.className = className;
  return node;
}

export function saveFile(name, body, type) {
  const url = URL.createObjectURL(new Blob([body], {type}));
  const link = el('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function drawLineTree(target, topology, callback) {
  const sources = new Set(topology.filter(asset => asset.from).map(asset => asset.to));
  const root = topology.find(asset => !asset.from && !sources.has(asset.id));
  target.replaceChildren();
  if (!root) return;

  function control(asset) {
    const button = el('button', `${asset.id} · ${asset.label}`, 'asset-button');
    button.type = 'button';
    button.addEventListener('click', () => callback(asset, button));
    return button;
  }

  function tree(bus) {
    const item = el('li');
    item.append(control(bus));
    const downstream = topology.filter(branch => branch.from === bus.id);
    if (!downstream.length) return item;
    const group = el('ul');
    for (const branch of downstream) {
      const child = tree(topology.find(asset => asset.id === branch.to));
      child.prepend(control(branch));
      group.append(child);
    }
    item.append(group);
    return item;
  }

  target.append(tree(root));
}
