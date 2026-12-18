// Conservative product-only catalog; generic benefits never become product prices.
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const blocked=/(?:\b(?:servicos?|services?|assinaturas?|subscriptions?|streaming|viagens?|travel|turismo|tourism|hospedagem|hotel|passagens?|seguros?|insurance|emprestimos?|remessas?|cambio|financeiro|educacao|education|cursos?|consultoria|consultation|voucher|vouchers|gift cards?|vale[- ]?(?:compra|presente)|cashback|cupom|cupons|coupons?|descontos?|discounts?|promocoes|ofertas|plano mensal|mensalidade|recarga)\b|\d\s*%\s*(?:off|de desconto))/i;
const physical=/(?:\b(?:casa|home|cozinha|kitchen|utilidades|moveis|furniture|decoracao|eletrodomesticos?|eletroportateis|eletronicos?|electronics|informatica|computadores?|hardware|celulares?|smartphones?|telefonia|moda|fashion|roupas?|vestuario|calcados?|sapatos?|acessorios?|bolsas?|malas?|infantil|criancas?|bebes?|brinquedos?|toys?|games?|gamer|pet|pets|animais|esporte|esportes|fitness|sports|automotivo|automotive|pneus?|ferramentas?|tools|construcao|jardim|garden|beleza|beauty|cosmeticos?|perfumaria|livros?|books|religios[oa]s?|religiao|religion|biblias?|devocionais?|tercos?|espiritualidade|relogios?|joias?|colecionaveis|papelaria|office|alimentos?)\b)/i;
export function lomadeePhysical(title,categories){
 const name=normalize(title),cats=(Array.isArray(categories)?categories:[categories]).map(normalize);
 return Boolean(name.trim())&&!blocked.test(name)&&!cats.some(x=>blocked.test(x))&&cats.some(x=>physical.test(x));
}

// Internal taxonomy, separate from the original feed. Strong product nouns only;
// merchant name alone cannot turn a generic benefit into a physical item.
const taxonomy=[
 // Adult collectibles (Funko etc.) are not children's products; no group receives them automatically.
 ['colecionaveis','Colecionáveis',/\b(?:funko|colecionaveis?|action figures?|estatuetas?)\b/],
 ['religioso','Artigos religiosos',/\b(?:biblias?|tercos?|rosarios?|crucifixos?|devocionais?|escapularios?|mis(s|ç)ais|imagem (?:sacra|de santo))\b/],
 ['mundo-pet','Pet',/\b(?:racao|arranhador|comedouro|bebedouro pet|coleira|areia sanitaria|tapete higienico|cama pet|brinquedo para (?:cao|cachorro|gato))\b/],
 ['mundo-infantil','Infantil',/\b(?:brinquedos?|bonecas?|bonecos?|pelucias?|carrinhos de bebe|bercos?|fraldas?|mamadeiras?|chupetas?|lego|quebra-cabecas?|massinha|chocalhos?|miniaturas?|blocos de montar|blocos de construcao|mega bloks|mesa de agua|mesa de atividades|escorregador|gangorra|velotrol|triciclo|piscina de bolinhas|casinha infantil|roupa infantil|vestido infantil|tenis infantil|sandalia infantil|body bebe|macacao bebe|infantil|bebe|blocos? de montar|mega ?bloks|hot ?wheels|barbie|playset|pista de (?:corrida|carrinhos?)|jogos? de tabuleiro|fantoches?|nerf|fisher[- ]?price|baby alive|polly pocket|playmobil|carrinhos? de (?:controle remoto|brinquedo)|kit medico de brinquedo|massa de modelar|slime|brinquedos? educativos?|patinete infantil|fantasia infantil)\b/],
 ['automotivo','Automotivo',/\b(?:pneus?|calotas?|palhetas?|oleo motor|bateria automotiva|central multimidia|tapete automotivo|pastilha de freio|capacete motocicl|amortecedor)\b/],
 ['esporte-fitness','Esporte e Fitness',/\b(?:halter(?:es)?|anilhas?|esteiras? ergometricas?|bicicletas? ergometricas?|kettlebell|chuteiras?|raquetes?|bola de (?:futebol|volei|basquete)|tenis de corrida|luvas? de boxe|colchonete|elastico de treino|equipamento fitness|whey)\b/],
 ['gamer','Gamer',/\b(?:gamer|gamepad|console|joystick|placa de video)\b/],
 ['tecnologia','Eletrônicos',/\b(?:smartphones?|notebooks?|tablets?|fones? bluetooth|headphones?|monitores?|roteadores?|carregadores?|ssd|pendrive|smartwatch|teclados?|mouse|celulares?)\b/],
 ['ferramentas','Ferramentas',/\b(?:furadeiras?|parafusadeiras?|alicates?|serras? eletricas?|chaves? de fenda|martelos?|esmerilhadeiras?|trenas?)\b/],
 ['beleza-cuidados','Beleza',/\b(?:shampoos?|condicionadores?|perfumes?|batons?|cremes? faciais?|hidratantes?|sabonetes?|protetor solar|maquiagem|mascara capilar|secador de cabelo)\b/],
 ['casa-utilidades','Casa',/\b(?:fogao|fogoes|forno eletrico|lavadoras? de roupas?|maquinas? de lavar|panelas?|frigideiras?|cac(a|ar)olas?|assadeiras?|talheres?|faqueiros?|pratos?|copos?|tacas?|canecas?|chaleiras?|bules?|garrafas? termicas?|potes?|travessas?|formas? de bolo|escorredores?|lixeiras?|organizadores?|jarras?|baldes?|sof(a|as)|poltronas?|mesas?|cadeiras?|estantes?|armarios?|camas?|colchoes?|cortinas?|tapetes?|toalhas?|roupa de cama|air fryer|liquidificadores?|cafeteiras?|utensilios?|tampas?|conchas?|esp(a|at)ulas?|tigelas?|facas?|tabuas?|raladores?|pegadores?|coadores?|filtros? de cafe|fruteiras?|saleiros?|açucareiros?|acucareiros?|cestos?|bandejas?|porta talheres)\b/],
 ['moda-estilo','Moda',/\b(?:camisetas?|camisas?|calcas?|jeans|vestidos?|saias?|blusas?|shorts?|bermudas?|tenis|sapatos?|sandalias?|chinelos?|bolsas?|mochilas?|jaquetas?|meias?|pijamas?|conjunto de roupa)\b/]
];
export function classifyLomadee(title,categories=[],variant=''){
 const name=normalize(title+' '+variant),cats=Array.isArray(categories)?categories.filter(c=>typeof c==='string'&&c.trim()).map(c=>c.trim()):[];
 if(!name.trim()||blocked.test(name)||cats.some(c=>blocked.test(normalize(c))))return null;
 const original=cats.join(' > ').slice(0,400);
 // Prefer a specific product phrase, never infer missing facts from category or brand.
 const matches=taxonomy.filter(([, ,re])=>re.test(name));
 // Specific audience/product intent beats broad nouns (e.g. infant shoes, pet bed).
 const explicit=matches.find(([slug])=>['colecionaveis','religioso','mundo-pet','mundo-infantil','automotivo','esporte-fitness','gamer'].includes(slug));
 const hit=explicit|| (matches.length===1?matches[0]:null);
 if(hit){const [segment,category,re]=hit;return {category,segment,category_original:original,category_source:'title_rule',classification_evidence:'Termo do título: '+name.match(re)[0]};}
 if(cats.length&&lomadeePhysical(title,cats)&&lomadeePhysical(title,cats.at(-1)))return {category:cats.at(-1),segment:'',category_original:original,category_source:'provider',classification_evidence:'Categoria registrada pelo fornecedor'};
 return null;
}
