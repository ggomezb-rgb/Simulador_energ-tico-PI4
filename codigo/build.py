t=open('template2.html').read()
data=open('data1.js').read()+"\n"+open('data2.js').read()+"\n"+open('mejoras.js').read()
t=t.replace('/*DATA*/',data).replace('/*ENGINE*/',open('engine2.js').read())
open('index.html','w').write(t)
