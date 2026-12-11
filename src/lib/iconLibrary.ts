import packs from "./iconPacks.json" with { type: "json" };
/** Stable selection IDs shared by independently sourced local icon collections. */
const BASE_CATALOG = [
  {id:'logo-chrome', name:'Chrome', color:'#4285f4', apps:['chrome'], tags:'browser navegador google'},
  {id:'logo-edge', name:'Edge', color:'#087fbd', apps:['msedge'], tags:'browser navegador microsoft'},
  {id:'logo-firefox', name:'Firefox', color:'#d34d19', apps:['firefox'], tags:'browser navegador mozilla'},
  {id:'logo-discord', name:'Discord', color:'#5865f2', apps:['discord'], tags:'chat comunidade jogos'},
  {id:'logo-steam', name:'Steam', color:'#174b76', apps:['steam'], tags:'games jogos'},
  {id:'logo-whatsapp', name:'WhatsApp', color:'#128c47', apps:['whatsapp'], tags:'chat mensagens'},
  {id:'logo-slack', name:'Slack', color:'#611f69', apps:['slack'], tags:'chat trabalho'},
  {id:'logo-github', name:'GitHub', color:'#303641', apps:['githubdesktop'], tags:'codigo code desenvolvimento'},
  {id:'logo-skype', name:'Skype', color:'#0078c4', apps:['skype'], tags:'chat reuniao'},
  {id:'logo-docker', name:'Docker', color:'#147bb5', apps:['docker desktop'], tags:'code desenvolvimento'},
  {id:'logo-figma', name:'Figma', color:'#a149dd', apps:['figma'], tags:'design criacao'},
  {id:'logo-twitch', name:'Twitch', color:'#9146ff', apps:[], tags:'streaming live jogos'},
  {id:'logo-youtube', name:'YouTube', color:'#e52020', apps:[], tags:'video streaming'},
  {id:'logo-xbox', name:'Xbox', color:'#107c10', apps:[], tags:'jogos games'},
  {id:'logo-playstation', name:'PlayStation', color:'#06449b', apps:[], tags:'jogos games'},
  {id:'logo-instagram', name:'Instagram', color:'#bc287e', apps:[], tags:'social fotos'},
  {id:'logo-google', name:'Google', color:'#4285f4', apps:[], tags:'busca search'},
  {id:'logo-windows', name:'Windows', color:'#0078d4', apps:[], tags:'sistema system'},
  {id:'game-controller', name:'Jogos / Games', color:'#7b48d4', apps:[], tags:'games gaming jogos diversao lazer'},
  {id:'briefcase', name:'Trabalho / Work', color:'#3566b5', apps:[], tags:'work trabalho escritorio office produtividade'},
  {id:'school', name:'Estudos / Study', color:'#b9750b', apps:[], tags:'study estudos escola faculdade concursos education'},
  {id:'musical-notes', name:'Música / Music', color:'#c8337d', apps:[], tags:'musica music audio som'},
  {id:'film', name:'Vídeos / Movies', color:'#b83d34', apps:[], tags:'video cinema filmes movies streaming series'},
  {id:'code-slash', name:'Código / Code', color:'#3175ae', apps:[], tags:'codigo code programacao desenvolvimento dev'},
  {id:'brush', name:'Design / Arte', color:'#c04e9b', apps:[], tags:'design arte art criacao creative'},
  {id:'chatbubbles', name:'Conversas / Chat', color:'#228a78', apps:[], tags:'chat mensagens conversas social redes'},
  {id:'camera', name:'Fotos / Photos', color:'#9c6c36', apps:[], tags:'fotos photos camera fotografia'},
  {id:'wallet', name:'Finanças / Finance', color:'#23834b', apps:[], tags:'financas finance dinheiro money banco'},
  {id:'newspaper', name:'Notícias / News', color:'#376d91', apps:[], tags:'noticias news jornal leitura'},
  {id:'sparkles', name:'IA / AI', color:'#8357cf', apps:[], tags:'ia ai inteligencia artificial intelligence'},
  {id:'car-sport', name:'Carros / Cars', color:'#cf4b36', apps:[], tags:'carros cars automoveis auto'},
  {id:'bicycle', name:'Mobilidade / Bikes', color:'#d37d19', apps:[], tags:'motos bikes mobilidade transporte'},
  {id:'globe', name:'Internet / Web', color:'#2479b8', apps:[], tags:'internet web browser navegadores'},
  {id:'mail', name:'Email', color:'#426ac2', apps:[], tags:'email correio mail'},
  {id:'calendar', name:'Agenda / Calendar', color:'#ca443b', apps:[], tags:'agenda calendar calendario reunioes'},
  {id:'document-text', name:'Documentos / Documents', color:'#3865af', apps:[], tags:'documentos documents arquivos files'},
  {id:'cloud', name:'Nuvem / Cloud', color:'#367faf', apps:[], tags:'nuvem cloud backup'},
  {id:'construct', name:'Ferramentas / Tools', color:'#667182', apps:[], tags:'ferramentas tools utilitarios utilities sistema'},
  {id:'heart', name:'Saúde / Health', color:'#cf4b67', apps:[], tags:'saude health fitness'},
  {id:'airplane', name:'Viagens / Travel', color:'#317fab', apps:[], tags:'viagens travel ferias'},
  {id:'cart', name:'Compras / Shopping', color:'#b06c1d', apps:[], tags:'compras shopping lojas'},
  {id:'home', name:'Casa / Home', color:'#3b947d', apps:[], tags:'casa home pessoal personal'},
  {id:'folder', name:'Pasta / Folder', color:'#bf8c29', apps:[], tags:'pasta folder geral outros'},
];
type PackAsset = { file: string; sha256: string; source: string; resolvedSource: string };
export const PACKS = packs.packs;
const artwork = packs.icons as Record<string, { name: string; packs: Record<string, PackAsset> }>;
export const ICON_CATALOG = [...BASE_CATALOG, ...Object.entries(artwork).filter(([id]) => !BASE_CATALOG.some((item) => item.id === id)).map(([id, item]) => ({ id, name: ({ "logo-spotify": "Spotify", "logo-reddit": "Reddit", "app-safari": "Safari", "app-photos": "Photos", "app-settings": "Settings", "app-notes": "Notes", "app-chatgpt": "ChatGPT" } as Record<string, string>)[id] ?? (item.name.split(".").pop() ?? item.name).replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2"), color: "", apps: [] as string[], tags: item.name.replace(/[-_.]/g, " ") }))];
const EXTRA_APPS: Record<string, string[]> = { "logo-spotify": ["spotify"], "app-word": ["winword"], "app-excel": ["excel"], "app-powerpoint": ["powerpnt"], "app-outlook": ["outlook"], "app-teams": ["ms-teams", "teams"], "app-notion": ["notion"], "app-telegram": ["telegram"], "app-chatgpt": ["chatgpt"], "hyper-codex": ["codex"] };
export function packStyle(style?: string) { return style && style in PACKS ? style as keyof typeof PACKS : "ios"; }
export function packAsset(id: string | undefined, style?: string): PackAsset | undefined { return id ? artwork[id]?.packs[packStyle(style)] : undefined; }
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function libraryIcon(id: unknown) { return ICON_CATALOG.find((item) => item.id === id); }
export function searchLibrary(query: string, style?: string) { const words=normalize(query).split(/\s+/).filter(Boolean); return ICON_CATALOG.filter((item) => (!style || packAsset(item.id, style)) && words.every((word)=>normalize(`${item.name} ${item.tags}`).includes(word))); }
export function appLibraryIcon(_name: string, executable: string, chosen: string | undefined, style: string): string | null {
  if (chosen === 'native') return null;
  if (libraryIcon(chosen)) return packAsset(chosen, style) ? chosen! : null;
  if (style === 'original') return null;
  const base = normalize(executable.split(/[\\/]/).pop() ?? '').replace(/\.exe$/, '');
  const id = ICON_CATALOG.find((item)=>item.apps.includes(base) || EXTRA_APPS[item.id]?.includes(base))?.id;
  return id && packAsset(id, style) ? id : null;
}
export function categoryLibraryIcon(name: string, chosen?: string, _style?: string): string {
  if (libraryIcon(chosen)) return chosen!;
  const words=normalize(name).split(/[^a-z0-9]+/).filter(Boolean);
  return ICON_CATALOG.find((item)=>!item.id.startsWith('logo-') && words.some((word)=>normalize(item.tags).split(' ').includes(word)))?.id ?? 'folder';
}
