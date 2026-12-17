import zipfile, re, sys, shutil
src=sys.argv[1]; tmp=src+'.tmp'
zin=zipfile.ZipFile(src); zout=zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED)
def reorder(m):
    parts=dict((k, v) for v,k in [(x.group(0), x.group(1)) for x in re.finditer(r'<w:(top|left|bottom|right|between|bar)\b[^>]*/>', m.group(1))])
    return '<w:pBdr>'+''.join(parts[k] for k in ['top','left','bottom','right','between','bar'] if k in parts)+'</w:pBdr>'
for it in zin.infolist():
    d=zin.read(it.filename)
    if it.filename=='word/document.xml':
        d=re.sub(r'<w:pBdr>(.*?)</w:pBdr>', reorder, d.decode()).encode()
    zout.writestr(it, d)
zout.close(); shutil.move(tmp, src)
