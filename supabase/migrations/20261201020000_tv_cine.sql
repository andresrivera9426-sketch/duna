-- INV-6 · TV y Cine en Descubrir. Fuentes como datos (se actualizan con SQL, sin publicar app).
create table if not exists public.tv_channels (
  id text primary key, title text not null, kind text not null default 'youtube-live', channel_id text not null, handle text,
  group_name text, logo text, ord int not null default 100, enabled boolean not null default true, notes text, updated_at timestamptz not null default now());
alter table public.tv_channels enable row level security; -- sin políticas: solo la función descubrir (service role)
insert into public.tv_channels (id,title,channel_id,handle,group_name,ord,notes) values
 ('caracol','Caracol Televisión (señal digital)','UCcpE1fmG2qBZatj28bak2ng','@caracoltv','Caracol',10,'Live oficial de YouTube; puede no ser toda la parrilla de TV abierta'),
 ('noticias-caracol','Noticias Caracol','UC2Xq2PK-got3Rtz9ZJ32hLQ','@NoticiasCaracol','Caracol',20,'Live oficial de YouTube'),
 ('rcn','Canal RCN (señal digital)','UCSCAJJ1RJ4rfRTVW4gjYTpQ','@CanalRCN','RCN',30,'Live oficial de YouTube; puede no ser toda la parrilla de TV abierta'),
 ('noticias-rcn','Noticias RCN','UCnr6pbeXJmkNQJ9PSYle7QQ','@NoticiasRCN','RCN',40,'Live oficial de YouTube')
on conflict (id) do nothing;
create table if not exists public.cine_titles (
  ia_id text primary key, title text not null, year int, genre text, license text not null, license_url text not null, attribution text not null,
  basis text not null, file text not null, size_mb int, runtime text, ord int not null default 100, enabled boolean not null default true,
  verified_at date not null default current_date, updated_at timestamptz not null default now());
alter table public.cine_titles enable row level security;
create table if not exists public.cine_blocklist (ia_id text primary key, reason text, created_at timestamptz not null default now());
alter table public.cine_blocklist enable row level security;
insert into public.cine_titles (ia_id,title,year,genre,license,license_url,attribution,basis,file,size_mb,runtime,ord) values
 ('Sintel','Sintel',2010,'Animación','CC BY 3.0','https://creativecommons.org/licenses/by/3.0/','© copyright Blender Foundation | www.sintel.org','Película abierta de Blender Foundation (CC BY 3.0).','sintel-2048-stereo.mp4',283,'14:48',10),
 ('ElephantsDream','Elephants Dream',2006,'Animación','CC BY 3.0','https://creativecommons.org/licenses/by/3.0/','© Blender Foundation / Netherlands Media Art Institute | www.elephantsdream.org','Película abierta de Blender (CC BY).','ed_hd.mp4',68,'',20),
 ('BigBuckBunny_124','Big Buck Bunny',2008,'Animación','CC BY 3.0','https://creativecommons.org/licenses/by/3.0/','© copyright 2008, Blender Foundation | www.bigbuckbunny.org','Película abierta de Blender (CC BY).','Content/big_buck_bunny_720p_surround.mp4',62,'',30),
 ('Nosferatu_most_complete_version_93_mins.','Nosferatu',1922,'Terror · muda','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','F. W. Murnau, 1922','Publicada en 1922: en EE. UU. las obras publicadas antes de 1930 están en dominio público.','Nosferatu_1922_Symphony_of_Horror_512kb.mp4',395,'1:33.13',40),
 ('DasKabinettdesDoktorCaligariTheCabinetofDrCaligari','El gabinete del doctor Caligari',1920,'Terror · muda','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','Robert Wiene, 1920','Publicada en 1920 (antes de 1930).','The_Cabinet_of_Dr._Caligari_512kb.mp4',222,'51 min',50),
 ('The_General_Buster_Keaton','El maquinista de La General',1926,'Comedia · muda','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','Buster Keaton y Clyde Bruckman, 1926','Publicada en 1926 (antes de 1930).','The_General.mp4',412,'1:18:44',60),
 ('ThePhantomoftheOpera','El fantasma de la ópera',1925,'Terror · muda','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','Rupert Julian, 1925','Publicada en 1925 (antes de 1930).','Phantom_of_the_Opera_512kb.mp4',464,'106 min',70),
 ('his_girl_friday','Luna nueva (His Girl Friday)',1940,'Comedia','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','Howard Hawks, 1940','Derechos no renovados en EE. UU.; citada habitualmente como dominio público.','his_girl_friday.mp4',575,'1:31:44',80),
 ('Night.Of.The.Living.Dead_1080p','La noche de los muertos vivientes',1968,'Terror','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','George A. Romero, 1968','Se estrenó sin aviso de copyright válido: dominio público en EE. UU.','NightOfTheLivingDead_DVD9.mp4',597,'01:35:06',90),
 ('house_on_haunted_hill_ipod','La casa de la colina embrujada',1959,'Terror','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','William Castle, 1959','Citada como dominio público en EE. UU.','house_on_haunted_hill_512kb.mp4',317,'01:14:43',100),
 ('Detour','Detour',1945,'Cine negro','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','Edgar G. Ulmer, 1945','Derechos no renovados: dominio público en EE. UU.','Detour.mp4',424,'67 min',110),
 ('The_Little_Shop_of_Horrors.mpeg','La tiendita del horror',1960,'Comedia · terror','Dominio público (EE. UU.)','https://creativecommons.org/publicdomain/mark/1.0/','Roger Corman, 1960','Se publicó sin aviso de copyright: dominio público en EE. UU.','The_Little_Shop_of_Horrors.mp4',453,'1:12:30',120)
on conflict (ia_id) do nothing;
-- Pista del último live conocido (el servidor igual comprueba en cada resolución que siga en vivo, del mismo canal y embebible)
alter table public.tv_channels add column if not exists last_live_id text, add column if not exists last_live_at timestamptz;
update public.tv_channels set last_live_id = case id when 'caracol' then 'HyuGqSkoeJg' when 'noticias-caracol' then 'MYZi0THS3B0' when 'rcn' then '_ARCBovOsTE' when 'noticias-rcn' then '27K7y7Ejw1o' end where last_live_id is null;
