-- =====================================================================
-- Te nommer administrateur (une seule fois, après avoir créé ton compte sur le site)
-- Remplace l'adresse ci-dessous par celle de ton compte, puis Run.
-- =====================================================================
update public.profiles set role = 'admin'
where id = (select id from auth.users where lower(email) = lower('TON-ADRESSE@exemple.fr'));

-- vérification : doit afficher ton pseudo avec le rôle admin
select p.pseudo, p.role, u.email from public.profiles p join auth.users u on u.id = p.id where p.role = 'admin';
