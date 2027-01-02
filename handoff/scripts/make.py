import re,sys
src='/home/user/learn-and-play/dist-demo/index.html'; out='/tmp/claude-0/s/974011928353/scratchpad/trial/site/index.html'
games=sys.argv[1]
s=open(src,encoding='utf-8').read()
meta=f'''<title>Lek og lær: prøveversjon</title>
<meta name="claude:search" content="Lek og lær, prøveversjon: et mattespill i en havn, på norsk og engelsk. Ta et skift på tre jobber mens været stenger noen steder, og spill {games}. To forsøk på hver oppgave, med hjelp som tegning. Bygg fartøy i Verkstedet, og ta slepebåten, dronen, sjøflyet, ubåten og raketten ut på tur. Trial of a maths game set in a harbour at dusk, in 3D.">'''
assert s.count('<title>Lek og lær</title>')==1
s=s.replace('<title>Lek og lær</title>',meta)
open(out,'w',encoding='utf-8').write(s); print(len(s), len(re.search(r'claude:search" content="([^"]*)"',s).group(1)))
