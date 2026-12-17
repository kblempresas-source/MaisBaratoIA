// Conservative product-only catalog; generic benefits never become product prices.
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const blocked=/(?:\b(?:servicos?|services?|assinaturas?|subscriptions?|streaming|viagens?|travel|turismo|tourism|hospedagem|hotel|passagens?|seguros?|insurance|emprestimos?|remessas?|cambio|financeiro|educacao|education|cursos?|consultoria|consultation|voucher|vouchers|gift cards?|vale[- ]?(?:compra|presente)|cashback|cupons?|coupons?|descontos?|discounts?|promocoes|ofertas|plano mensal|mensalidade|recarga)\b|\d\s*%\s*(?:off|de desconto))/i;
const physical=/(?:\b(?:casa|home|cozinha|kitchen|utilidades|moveis|furniture|decoracao|eletrodomesticos?|eletroportateis|eletronicos?|electronics|informatica|computadores?|hardware|celulares?|smartphones?|telefonia|moda|fashion|roupas?|vestuario|calcados?|sapatos?|acessorios?|bolsas?|malas?|infantil|criancas?|bebes?|brinquedos?|toys?|games?|gamer|pet|pets|animais|esporte|esportes|fitness|sports|automotivo|automotive|pneus?|ferramentas?|tools|construcao|jardim|garden|beleza|beauty|cosmeticos?|perfumaria|livros?|books|religios[oa]s?|religiao|religion|biblias?|devocionais?|tercos?|espiritualidade|relogios?|joias?|colecionaveis|papelaria|office|alimentos?)\b)/i;
export function lomadeePhysical(title,categories){
 const name=normalize(title),cats=(Array.isArray(categories)?categories:[categories]).map(normalize);
 return Boolean(name.trim())&&!blocked.test(name)&&!cats.some(x=>blocked.test(x))&&cats.some(x=>physical.test(x));
}
