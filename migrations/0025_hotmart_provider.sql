-- Preserve existing provider settings, policies and community invitations.
INSERT OR IGNORE INTO providers(slug,name,kind,status,notes) VALUES('hotmart','Hotmart','network','review','Fornecedor complementar de produtos digitais. Integração técnica e permissões a validar.');
INSERT OR IGNORE INTO provider_policies(provider) VALUES('hotmart');
