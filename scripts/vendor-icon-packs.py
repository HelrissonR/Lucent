from pathlib import Path
import json,hashlib,shutil,subprocess,zipfile,re,xml.etree.ElementTree as ET
root=Path.cwd(); sources=root.parent/'icon-sources'; out=root/'src/assets/real-icon-packs'; out.mkdir(parents=True,exist_ok=True)
# Source artwork is copied, not redrawn/recolored. IDs preserve existing user choices.
mac={'logo-chrome':'google-chrome','logo-edge':'microsoft-edge','logo-firefox':'firefox','logo-discord':'discord','logo-steam':'steam','logo-whatsapp':'whatsapp','logo-slack':'slack','logo-github':'github-desktop','logo-skype':'skype','logo-docker':'docker','logo-figma':'figma','logo-twitch':'twitch','logo-youtube':'youtube','logo-spotify':'spotify-client','logo-instagram':'instagram','logo-google':'google','game-controller':'applications-games','briefcase':'applications-office','school':'applications-education','musical-notes':'gnome-music','film':'totem','code-slash':'visual-studio-code','brush':'applications-graphics','chatbubbles':'org.gnome.Chatty','camera':'accessories-camera','wallet':'accessories-calculator','newspaper':'internet-news-reader','sparkles':'chatgpt','car-sport':'applications-other','globe':'web-browser','mail':'internet-mail','calendar':'calendar','document-text':'libreoffice-writer','cloud':'google-drive','construct':'preferences-system','heart':'health','home':'user-home','folder':'file-manager','app-notes':'tomboy','app-settings':'preferences-system','app-calculator':'accessories-calculator','app-maps':'gnome-maps'}
one={'google.chrome':'logo-chrome','microsoft.edge':'logo-edge','github.github':'logo-github','google.youtube':'logo-youtube','meta.instagram':'logo-instagram','google.google':'logo-google','spotifyab.spotify':'logo-spotify','samsung.gaminghub':'game-controller','google.play-games':'app-play-games','google.docs':'document-text','google.gmail':'mail','google.messages':'chatbubbles','google.photos':'camera','google.gemini':'sparkles','google.drive':'cloud','google.keep':'app-notes','google.maps':'app-maps','netflix.netflix':'film','openai.chatgpt':'app-chatgpt','microsoft.word':'app-word','microsoft.excel':'app-excel','microsoft.teams':'app-teams','microsoft.outlook':'app-outlook','microsoft.power-point':'app-powerpoint','notionlabs.notion':'app-notion','telegram.telegram':'app-telegram'}
ios={'com.google.ios.youtube':'logo-youtube','com.burbn.instagram':'logo-instagram','com.spotify.client':'logo-spotify','com.reddit.Reddit':'logo-reddit','com.apple.camera':'camera','com.apple.DocumentsApp':'folder','com.apple.mobilemail':'mail','com.apple.mobileSMS':'chatbubbles','com.apple.MobileSMS':'chatbubbles','com.apple.Home':'home','com.apple.Health':'heart','com.apple.tv':'film','com.apple.Preferences':'app-settings','com.apple.mobilenotes':'app-notes','com.google.Maps':'app-google-maps','com.apple.Maps':'app-maps','com.apple.mobilesafari':'app-safari','com.apple.mobileslideshow':'app-photos','com.apple.iBooks':'school','com.apple.Passbook':'wallet'}
hyper={'microsoft_edge':'logo-edge','steam':'logo-steam','github':'logo-github','whatsapp':'logo-whatsapp','youtube':'logo-youtube','instagram':'logo-instagram','google':'logo-google','generic_camera':'camera','generic_files':'folder','generic_notes':'app-notes','generic_settings':'app-settings','generic_gallery':'app-photos','gmail':'mail','messages':'chatbubbles','mi_health':'heart','google_maps':'app-maps','miui_calculator':'app-calculator','chatgpt':'app-chatgpt','google_gemini':'sparkles','google_drive':'cloud','telegram':'app-telegram','themed_icon_calendar_31':'calendar','google_play_store':'game-controller'}
packinfo={
'ios':('ios','ColorfulOS','iOS theme artwork','AGPL-3.0','LICENSE','https://github.com/wei1769/ColorfulOS'),
'macos':('macos','WhiteSur','macOS-style desktop icon theme','GPL-3.0','COPYING','https://github.com/vinceliuice/WhiteSur-icon-theme'),
'oneui':('oneui','Not OneUI Icons','One UI community icon pack','MIT','LICENSE','https://github.com/azvyae/not-oneui-icons'),
'hyperos':('hyperos-mono','MonoIcon — Lawnicons','HyperOS monochrome library (not stock-color icons)','Apache-2.0','app/src/main/assets/lawnicons/LICENSE.txt','https://github.com/Jerrey-liang/MonoIcon')}
manifest={'packs':{},'icons':{}}; public=root/'public/licenses';public.mkdir(exist_ok=True)
sourcezip=zipfile.ZipFile(public/'icon-pack-sources.zip','w',zipfile.ZIP_DEFLATED)
def add(style,id,path,label):
 if not path.is_file():return
 original=path;repo=sources/packinfo[style][0]
 for _ in range(12):
  data=path.read_bytes()
  if path.suffix=='.svg' and not data.lstrip().startswith((b'<',b'\xef\xbb\xbf')):
   target=(path.parent/data.decode().strip()).resolve()
   if not target.is_relative_to(repo.resolve()) or not target.is_file():return
   path=target;continue
  break
 ext=path.suffix
 if ext=='.svg':
  if len(data)>2*1024*1024 or b'<!DOCTYPE' in data or b'<!ENTITY' in data:raise ValueError(path)
  node=ET.fromstring(data)
  for el in node.iter():
   if el.tag.split('}')[-1] in ['script','foreignObject','iframe','object','audio','video']:raise ValueError(path)
   for k,v in el.attrib.items():
    if k.split('}')[-1].lower().startswith('on'):raise ValueError(path)
    if k.split('}')[-1]=='href' and not (v.startswith('#') or v.startswith('data:image/png;base64,')):raise ValueError((path,k,v[:80]))
   if el.tag.split('}')[-1]=='style' and re.search(r'@import|url\(\s*["\']?(?!#)[a-z]+:',el.text or '',re.I):raise ValueError(path)
 elif ext=='.png':
  if not data.startswith(b'\x89PNG\r\n\x1a\n'):raise ValueError(path)
 else:return
 dest=out/style/(id+ext);dest.parent.mkdir(exist_ok=True);dest.write_bytes(data)
 rel=str(original.relative_to(repo)).replace('\\','/');resolved=str(path.relative_to(repo)).replace('\\','/')
 manifest['icons'].setdefault(id,{'name':label,'packs':{}})['packs'][style]={'file':f'{style}/{id}{ext}','sha256':hashlib.sha256(data).hexdigest(),'source':rel,'resolvedSource':resolved}
 sourcezip.writestr(f'{style}/{id}{ext}',data)
for style,(repo,name,description,license,licensefile,url) in packinfo.items():
 commit=subprocess.check_output(['git','-C',str(sources/repo),'rev-parse','HEAD'],text=True).strip()
 manifest['packs'][style]={'name':name,'description':description,'license':license,'url':url,'commit':commit}
 content=(sources/repo/licensefile).read_bytes();(public/f'{style}-icons-LICENSE.txt').write_bytes(content);sourcezip.writestr(f'{style}/LICENSE.txt',content)
 if style=='macos':
  for id,base in mac.items():add(style,id,sources/repo/f'src/apps/scalable/{base}.svg',base)
 elif style=='oneui':
  for path in sorted((sources/repo/'svg').glob('*.svg')):add(style,one.get(path.stem,'oneui-'+path.stem.replace('.','-')),path,path.stem)
 elif style=='ios':
  for path in sorted((sources/repo/'Library/Themes/Colorful Icon Theme.theme/IconBundles').glob('*.png')):add(style,ios.get(path.stem,'ios-'+path.stem.lower().replace('.','-')),path,path.stem)
 else:
  for path in sorted((sources/repo/'app/src/main/assets/lawnicons/masks').glob('*.png')):add(style,hyper.get(path.stem,'hyper-'+path.stem.replace('_','-')),path,path.stem.replace('_',' '))
  notice=(sources/repo/'app/src/main/assets/lawnicons/NOTICE.txt').read_bytes();(public/'hyperos-icons-NOTICE.txt').write_bytes(notice);sourcezip.writestr('hyperos/NOTICE.txt',notice)
manifest['packs']={key:{**value,'count':sum(key in icon['packs'] for icon in manifest['icons'].values())} for key,value in manifest['packs'].items()}
encoded=json.dumps(manifest,ensure_ascii=False,indent=2)+'\n';(root/'src/lib/iconPacks.json').write_text(encoded,encoding='utf-8');(public/'icon-packs.json').write_text(encoded,encoding='utf-8');sourcezip.writestr('manifest.json',encoded);sourcezip.close()
print(json.dumps(manifest['packs'],indent=2))
