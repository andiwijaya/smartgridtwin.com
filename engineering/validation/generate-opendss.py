"""Build an independent OpenDSS reference from the frozen Arunika input."""

import importlib.metadata
import json
import math
from pathlib import Path

from opendssdirect import dss


ROOT = Path(__file__).resolve().parent


def run(spec, case):
    dss('clear')
    dss(f'new circuit.arunika basekv={spec["baseKV"]} pu={spec["sourcePu"]} '
        f'bus1={spec["source"]} phases=3 r1=1e-8 x1=1e-8 r0=1e-8 x0=1e-8')
    for original in spec['branches']:
        branch = original | case['reinforced'] if case.get('reinforced', {}).get('id') == original['id'] else original
        dss(f'new line.{branch["id"]} bus1={branch["from"]}.1.2.3 bus2={branch["to"]}.1.2.3 '
            f'phases=3 length=1 units=km r1={branch["rOhm"]} r0={branch["rOhm"]} '
            f'x1={branch["xOhm"]} x0={branch["xOhm"]} c1=0 c0=0')
    for bus, load in case['loads'].items():
        kvar = 1000 * load['mw'] * math.tan(math.acos(load['pf']))
        dss(f'new load.{bus} bus1={bus}.1.2.3 phases=3 conn=wye kv={spec["baseKV"]} '
            f'kw={load["mw"] * 1000} kvar={kvar} model=1 vminpu=0.1 vmaxpu=2')
    dss(f'set voltagebases=[{spec["baseKV"]}]')
    dss('calcvoltagebases')
    dss('set controlmode=off tolerance=1e-10 maxiterations=150')
    dss('solve')
    if not dss.Solution.Converged():
        raise RuntimeError(f'OpenDSS did not converge for {case["id"]}')

    voltage = {}
    for bus in spec['buses']:
        dss.Circuit.SetActiveBus(bus)
        voltage[bus] = sum(dss.Bus.puVmagAngle()[::2]) / 3

    branches = []
    for branch in spec['branches']:
        dss.Circuit.SetActiveElement(f'line.{branch["id"]}')
        powers = dss.CktElement.Powers()[:6]
        currents = dss.CktElement.CurrentsMagAng()[:6:2]
        branches.append({'id': branch['id'], 'mw': sum(powers[::2]) / 1000,
                         'mvar': sum(powers[1::2]) / 1000, 'currentA': sum(currents) / 3,
                         'lossMw': dss.CktElement.Losses()[0] / 1e6})
    return {'id': case['id'], 'voltage': voltage, 'branches': branches,
            'lossMw': sum(branch['lossMw'] for branch in branches)}


if __name__ == '__main__':
    spec = json.loads((ROOT / 'reference-input.json').read_text(encoding='utf-8'))
    output = {'wrapperVersion': importlib.metadata.version('OpenDSSDirect.py'), 'engine': dss.Basic.Version(),
              'cases': [run(spec, case) for case in spec['cases']]}
    (ROOT / 'opendss-reference.json').write_text(json.dumps(output, indent=2) + '\n', encoding='utf-8', newline='\n')
