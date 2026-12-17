// Photos selected from Pexels, license: https://www.pexels.com/license/.
// Static IDs only; no user data in the image URL. Images are illustrative, not advertised products.
export const communityArt=Object.freeze({
  "tecnologia": {
    "id": 11857024,
    "source": "https://www.pexels.com/photo/a-laptop-and-headphones-on-a-desk-11857024/",
    "color": "#69caff",
    "alt": "Notebook e fones de ouvido",
    "position": "center"
  },
  "casa-utilidades": {
    "id": 28843329,
    "source": "https://www.pexels.com/photo/modern-living-room-with-stylish-decor-28843329/",
    "color": "#e4bc86",
    "alt": "Sala decorada com móveis contemporâneos",
    "position": "center"
  },
  "ferramentas": {
    "id": 5974048,
    "source": "https://www.pexels.com/photo/modern-convenient-screwdriver-drill-among-tools-for-carpentry-5974048/",
    "color": "#f8bc4c",
    "alt": "Furadeira e ferramentas de bancada",
    "position": "center"
  },
  "automotivo": {
    "id": 38773553,
    "source": "https://www.pexels.com/photo/dramatic-front-view-of-car-with-headlights-on-38773553/",
    "color": "#a0c8f6",
    "alt": "Automóvel com faróis acesos",
    "position": "center"
  },
  "moda-estilo": {
    "id": 8346027,
    "source": "https://www.pexels.com/photo/clothes-hanging-on-the-rack-8346027/",
    "color": "#f2adcb",
    "alt": "Roupas em tons neutros e terrosos",
    "position": "center"
  },
  "beleza-cuidados": {
    "id": 7795760,
    "source": "https://www.pexels.com/photo/display-of-cosmetics-7795760/",
    "color": "#e9b7dd",
    "alt": "Frascos de cosméticos e elementos botânicos",
    "position": "center"
  },
  "mundo-infantil": {
    "id": 4964350,
    "source": "https://www.pexels.com/photo/toy-bear-in-baby-bed-4964350/",
    "color": "#ffd19b",
    "alt": "Urso de pelúcia em berço",
    "position": "center 48%"
  },
  "esporte-fitness": {
    "id": 31015145,
    "source": "https://www.pexels.com/photo/close-up-of-dumbbells-in-modern-gym-31015145/",
    "color": "#a9ec7c",
    "alt": "Halteres em uma academia",
    "position": "center"
  },
  "mundo-pet": {
    "id": 16395150,
    "source": "https://www.pexels.com/photo/dog-and-cat-sitting-together-16395150/",
    "color": "#b9a3ff",
    "alt": "Cachorro e gato juntos",
    "position": "center 40%"
  },
  "gamer": {
    "id": 7774029,
    "source": "https://www.pexels.com/photo/game-controllers-on-the-table-7774029/",
    "color": "#ad9bff",
    "alt": "Controles de videogame com luzes neon",
    "position": "center"
  },
  "ofertas-inteligentes": {
    "id": 9743042,
    "source": "https://www.pexels.com/photo/a-magnifying-glass-on-a-graphing-paper-and-green-pen-9743042/",
    "color": "#76f5b0",
    "alt": "Lupa e papel quadriculado",
    "position": "center"
  },
  "ofertas-imperdiveis": {
    "id": 5872361,
    "source": "https://www.pexels.com/photo/red-paper-bags-5872361/",
    "color": "#ff918d",
    "alt": "Sacolas de compras vermelhas",
    "position": "center"
  },
  "preco-historico": {
    "id": 36488453,
    "source": "https://www.pexels.com/photo/calculator-and-notebook-on-study-desk-36488453/",
    "color": "#8fd8ff",
    "alt": "Calculadora e caderno de análise",
    "position": "center"
  },
  "cupons-descontos": {
    "id": 7986986,
    "source": "https://www.pexels.com/photo/sale-text-on-red-background-7986986/",
    "color": "#ffb37e",
    "alt": "Etiquetas de promoção",
    "position": "center"
  },
  "achadinhos-50": {
    "id": 12357525,
    "source": "https://www.pexels.com/photo/saving-graphic-design-with-piggy-bank-12357525/",
    "color": "#80e6d2",
    "alt": "Cofrinho e pequeno carrinho de compras",
    "position": "center"
  },
  "premium": {
    "id": 22032441,
    "source": "https://www.pexels.com/photo/wristwatch-on-black-background-22032441/",
    "color": "#efd293",
    "alt": "Relógio elegante em tecido escuro",
    "position": "center"
  },
  "descobertas": {
    "id": 4271696,
    "source": "https://www.pexels.com/photo/a-small-box-with-a-ribbon-4271696/",
    "color": "#a8c9ff",
    "alt": "Caixa de presente turquesa",
    "position": "center"
  },
  "cursos-produtos-digitais": {
    "id": 4492189,
    "source": "https://www.pexels.com/photo/focused-woman-using-laptop-while-attending-online-webinar-4492189/",
    "color": "#77d9bd",
    "alt": "Estudo online com notebook e material de anotações",
    "position": "center"
  },
  "religioso": {
    "id": 4330070,
    "source": "https://www.pexels.com/photo/a-bible-with-wooden-cross-4330070/",
    "color": "#e5c58e",
    "alt": "Bíblia aberta e cruz de madeira",
    "position": "center 48%"
  },
  "ofertas-relampago": {
    "id": 7224866,
    "source": "https://www.pexels.com/photo/close-up-photo-of-hourglass-7224866/",
    "color": "#ffc38d",
    "alt": "Ampulheta em ambiente escuro",
    "position": "center"
  }
});
export const photoUrl=art=>'https://images.pexels.com/photos/'+art.id+'/pexels-photo-'+art.id+'.jpeg?auto=compress&cs=tinysrgb&w=640&h=360&fit=crop';
export function categoryArt(slug){return Object.hasOwn(communityArt,slug)?communityArt[slug]:null;}
