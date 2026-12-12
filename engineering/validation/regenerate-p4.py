"""Independent balanced snapshot checks on synthetic Arunika data. Requires OpenDSSDirect.py."""
import math,json,sys
from pathlib import Path
root=Path(__file__).resolve().parent
from opendssdirect import dss
data=json.loads((root/'arunika-input.json').read_text(encoding='utf-8'))
model=data['input']['design']['model']
def q(p,pf):
    return p*math.tan(math.acos(pf))
def run(p,sign=1,n=0,solar=0,island=None):
    branches=model['branches']
    city=19 if solar else 20
    loads=[('Kota',city,q(city,.98)),('Pabrik',14+p+n*.022-solar,q(14,.95)+sign*q(p,.95))]
    if island:
        mw,pf,rating=island
        branches=[dict(id='tie',**{'from':'Sumber','to':'island'},rOhm=.1,xOhm=.2,ratingMVA=rating)]
        loads=[('island',mw,q(mw,pf))]
    dss('clear')
    dss('new circuit.audit basekv=20 pu=1 bus1=Sumber phases=3 r1=1e-8 x1=1e-8 r0=1e-8 x0=1e-8')
    for line in branches:
        dss(f'new line.{line["id"]} bus1={line["from"]}.1.2.3 bus2={line["to"]}.1.2.3 phases=3 length=1 units=km r1={line["rOhm"]} r0={line["rOhm"]} x1={line["xOhm"]} x0={line["xOhm"]} c1=0 c0=0')
    for bus,mw,mvar in loads:
        dss(f'new load.{bus} bus1={bus}.1.2.3 phases=3 conn=wye kv=20 kw={mw*1000} kvar={mvar*1000} model=1 vminpu=0.1 vmaxpu=2')
    dss('set voltagebases=[20]')
    dss('calcvoltagebases')
    dss('set controlmode=off tolerance=1e-10 maxiterations=150')
    dss('solve')
    assert dss.Solution.Converged()
    loading={}
    for line in branches:
        dss.Circuit.SetActiveElement('line.'+line['id'])
        amps=sum(dss.CktElement.CurrentsMagAng()[:6:2])/3
        loading[line['id']]=amps*math.sqrt(3)*20/(line['ratingMVA']*1000)*100
    if island or solar:
        return dict(solarMW=solar,receiving=island,loadingPct=loading,amps=amps)
    return dict(loadMW=p,loadMVAr=sign*q(p,.95),evCount=n,MW=34+p+n*.022,loadingPct=loading)
out=dict(engine=dss.Basic.Version(),time='17:00 WIB',study='B, normal, 20 kV. EV 22 kW PF 1. Synthetic.',rows=[run(*x) for x in [(0,),(3.3,),(3.4,),(3.4,-1),(4,-1),(0,1,168),(0,1,169),(3.3,1,3),(3.3,1,4),(3.3,1,168)]])
assert out==json.loads((root/'arunika-p4.json').read_text(encoding='utf-8'))
extra=dict(engine=out['engine'],baseKV=20,seriesOhm=[.1,.2],cityMW=19,plantMW=14,reverseTime='10:00 WIB',
           reverse=run(0,solar=34),islands=[run(0,island=x) for x in [(20,.98,25),(7,.95,20),(14,.95,20)]])
if len(sys.argv)>1:
    Path(sys.argv[1]).write_text(json.dumps(extra,indent=2)+'\n',encoding='utf-8')
else:
    assert json.loads(json.dumps(extra))==json.loads((root/'arunika-islands.json').read_text(encoding='utf-8'))
print('OpenDSSDirect verified 10 P/Q and EV snapshots, 1 reverse and 3 independent islands')
