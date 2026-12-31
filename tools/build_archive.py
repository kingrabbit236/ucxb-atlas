"""Build the static observation index using only catalog metadata. Python 3.10+.
Run python tools/build_archive.py <new-cache-directory-outside-the-site>.
"""
import csv, datetime as dt, gzip, hashlib, io, json, re, sys, time, urllib.parse, urllib.request
from collections import defaultdict
from math import asin, cos, degrees, radians, sin, sqrt
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HEA = 'https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/heasarc_'
ESA = 'https://nxsa.esac.esa.int/tap-server/tap/sync?'
RADII = {'nicermastr':4,'xmmmaster':15,'xtemaster':30,'numaster':9}
MJD0 = dt.datetime(1858,11,17)
def date(x):
    return str((MJD0 + dt.timedelta(days=float(x))).date()) if x else ''
def number(x):
    return float(x) if x else None
def cached(path,url):
    if not path.exists():
        for attempt in range(4):
            try:
                with urllib.request.urlopen(url,timeout=120) as f:
                    content=f.read()
                if not content.startswith((b'\x1f\x8b',b'observation_id,')):
                    raise ValueError('Unexpected metadata response')
                path.write_bytes(content)
                break
            except (OSError,ValueError):
                if attempt==3: raise
                time.sleep(2**attempt)
    return path.read_bytes()

def table(name,cache,manifest):
    url=HEA+name+'.tdat.gz'
    raw=cached(cache/(name+'.gz'),url)
    with gzip.open(io.BytesIO(raw),'rt',encoding='latin1') as f:
        for line in f:
            if 'TOTAL ROWS:' in line: total=int(line.split(':')[-1])
            if 'LAST MODIFIED:' in line: modified=line.partition('MODIFIED:')[2].strip()[:10]
            if line.startswith('line[1]'): keys=line.partition(' = ')[2].split()
            if line.startswith('<DATA>'): break
        manifest[name]=dict(date=modified,rows=total,sha256=hashlib.sha256(raw).hexdigest(),url=url)
        count=0
        for line in f:
            if line.startswith('<END>'): break
            cols=line.rstrip('\r\n').split('|')
            assert len(cols)==len(keys)+1 and not cols[-1]
            count+=1
            yield dict(zip(keys,cols))
        assert count==total

def distance(a,b,s):
    h=sin(radians(b-s['dec_deg'])/2)**2 + cos(radians(b))*cos(radians(s['dec_deg']))*sin(radians(a-s['ra_deg'])/2)**2
    return degrees(2*asin(sqrt(min(1,h))))*60

def exposures(ids,cache):
    result=defaultdict(list)
    for n in range(0,len(ids),40):
        group=ids[n:n+40]
        query=("select top 8000 observation_id,exposure_id,instrument,mode_friendly_name,is_scientific,duration,start_utc,filter "
               "from xsa.v_exposure where instrument in ('EPN','EMOS1','EMOS2') and observation_id in ("+
               ','.join("'"+v+"'" for v in group)+")")
        key='xsa-'+hashlib.sha256(query.encode()).hexdigest()[:16]+'.csv'
        url=ESA+urllib.parse.urlencode(dict(REQUEST='doQuery',LANG='ADQL',FORMAT='csv',QUERY=query))
        f=cache/key
        raw=cached(f,url)
        rows=list(csv.DictReader(io.StringIO(raw.decode('utf8'))))
        assert len(rows)<8000
        for row in rows:
            oid=row['observation_id']
            assert oid in group
            if row['is_scientific']=='true':
                result[oid].append([row['instrument'],row['mode_friendly_name'],number(row['duration']),row['exposure_id'],row['filter']])
    return result

def canonical(name):
    # Catalogue aliases use spaces, underscores and several minus symbols.
    return re.sub(r'[^a-z0-9+.-]', '', name.lower().replace('−','-').replace('–','-'))

def build(cache):
    if cache.resolve().is_relative_to(ROOT):raise ValueError('Keep metadata cache outside the website')
    cache.mkdir(exist_ok=True,parents=True)
    sources=json.loads((ROOT/'data.js').read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))['sources']
    assert len(sources)==len(set(d['id'] for d in sources))
    today=dt.datetime.now(dt.timezone.utc).date().isoformat()
    aliases=defaultdict(set)
    for src in sources:
        for alias in [src['name'],*src['alias'].split(' · ')]:
            if len(canonical(alias))>=6:aliases[canonical(alias)].add(src['id'])
    meta={}
    index=[]
    for mission,(table_id,radius) in enumerate(RADII.items()):
        master={}
        for d in table(table_id,cache,meta):
            if not all(d[k] for k in ('time','ra','dec','obsid')) or date(d['time'])>today:continue
            if mission==2 and d['status']!='archived':continue
            if mission in (1,3) and d['status'] not in ('observed','processed','archived'):continue
            a,b=float(d['ra']),float(d['dec'])
            target=d.get('name',d.get('target_name',''))
            if mission==3:target=re.sub(r'(?<=\d)[mpd](?=\d)',lambda m:{'m':'-','p':'+','d':'.'}[m[0]],target)
            named=aliases.get(canonical(target),set())
            pairs=[]
            for s in sources:
                if s['id'] not in named and abs(b-s['dec_deg'])*60>radius:continue
                sep=distance(a,b,s)
                if sep<=radius or s["id"] in named:pairs.append([s['id'],round(sep,4)])
            if pairs:
                assert d['obsid'] not in master
                master[d['obsid']]=(d,pairs)
        if mission==1:
            science=exposures(list(master),cache)
            assert len(science)>.7*len(master)
        if mission==2:
            proc=defaultdict(list)
            # Exclude A/Z before/after slews. Preserve S raster scans separately.
            for p in table('xteprocess',cache,meta):
                if p['short_obsid'] in master and p['event_flag'] not in ('A','Z'):
                    modes=p['pca_configs'].strip(':').replace(':',' ')
                    proc[p['short_obsid']].append([p['event_flag'],number(p['exposure']),modes])
        for oid,(d,matches) in master.items():
            status=d.get('status',d.get('processing_status'))
            release=date(d.get('public_date',d.get('archived_date')))
            if mission==0:
                extra=[number(d['exposure']),d['num_fpm'],d['obs_type']]
            if mission==1:
                extra=[science[oid],[[d[k+'_mode'],number(d[k+'_time'])] for k in ('pn','mos1','mos2')]]
            if mission==2:
                extra=[d['cycle'],number(d['exposure']),proc[oid]]
            if mission==3:
                extra=[number(d['exposure_a']),number(d['exposure_b']),d['observation_mode'],d['instrument_mode'],d['issue_flag'],d['comments'],d['spacecraft_mode']]
            index.append([mission,oid,d.get('name',d.get('target_name')),date(d['time']),float(d['ra']),float(d['dec']),status,release,matches,extra])
        print(table_id,len(master))
    assert len(index)==len({tuple(v[:2]) for v in index})
    payload=dict(snapshot=today,metadata=meta,radii=list(RADII.values()),records=index)
    dest=ROOT/'observations.js'
    dest.write_text('const OBS = '+json.dumps(payload,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')

if __name__=='__main__':build(Path(sys.argv[1]))
