-- New preset only: never change existing communities, invites or settings.
INSERT OR IGNORE INTO communities(slug,name,kind,description,icon,min_score,featured,sort_order,category_include)
VALUES('religioso','Fé & Espiritualidade','segment','Bíblias, livros devocionais, artigos religiosos, acessórios e presentes para fortalecer sua fé no dia a dia.','✦',75,0,19,'Religioso,Artigos religiosos,Bíblias,Devocionais,Livros religiosos,Espiritualidade');
