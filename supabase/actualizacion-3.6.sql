-- Tu Negocio en Línea HN — versión 3.6: lista de países, departamentos, municipios y aldeas.
-- Ejecútalo en Supabase > SQL Editor ANTES de subir el sitio 3.6. Después ejecuta
-- actualizacion-3.6-aldeas.sql (las aldeas de Honduras). Los dos se pueden ejecutar más de una vez.
--
-- Qué hace:
--  1) Países con lista: Honduras, Guatemala, El Salvador, Nicaragua y Costa Rica, cada uno con el
--     nombre de sus divisiones (Departamento/Provincia y Municipio/Distrito/Cantón). Y Estados Unidos:
--     sus 50 estados, Washington D. C. y Puerto Rico en lista; la ciudad se escribe a mano.
--  2) Todos sus departamentos (o provincias) y municipios (o distritos, o cantones). Los municipios
--     que ya tenías se conservan: si coinciden con uno oficial se corrige el nombre; si estaban mal
--     escritos ("Goascoran", "guascoran") se unen al oficial y se pasan sus tiendas, clientes,
--     delivery, publicidad y compradores.
--  3) Aldeas: tabla por municipio. Cada aldea nueva que alguien escribe se guarda sola y se le sugiere
--     a los siguientes. Desde el panel (Aldeas) se corrigen, se unen y se borran.
--  4) Clientes, tiendas y compradores: país, departamento y municipio quedan escritos igual que en la
--     lista, y la aldea con el nombre de la lista.
--  5) app_ubicaciones(version): la App baja la lista una vez y solo otra vez cuando cambia.

create extension if not exists pg_trgm with schema extensions;
-- Mientras corre este archivo, corregir nombres no cuenta como "uso" de una aldea
select set_config('tnl.sin_contar', '1', false);
create extension if not exists fuzzystrmatch with schema extensions;

-- ===========================================================================
-- 1) Países con lista
-- ===========================================================================
create table if not exists public.paises (
  codigo text primary key check (codigo ~ '^[A-Z]{2}$'),
  nombre text not null check (char_length(nombre) between 1 and 60),
  codigo_tel text not null unique check (codigo_tel ~ '^[0-9]{1,4}$'),
  etiqueta_region text not null default 'Departamento',
  etiqueta_ciudad text not null default 'Municipio',
  orden int not null default 0
);
insert into public.paises (codigo, nombre, codigo_tel, etiqueta_region, etiqueta_ciudad, orden) values
  ('HN', 'Honduras', '504', 'Departamento', 'Municipio', 1),
  ('GT', 'Guatemala', '502', 'Departamento', 'Municipio', 2),
  ('SV', 'El Salvador', '503', 'Departamento', 'Distrito', 3),
  ('NI', 'Nicaragua', '505', 'Departamento', 'Municipio', 4),
  ('CR', 'Costa Rica', '506', 'Provincia', 'Cantón', 5),
  -- Estados Unidos: el estado se elige de la lista y la ciudad se escribe (no hay lista de ciudades)
  ('US', 'Estados Unidos', '1', 'Estado', 'Ciudad', 6)
on conflict (codigo) do update set nombre = excluded.nombre, codigo_tel = excluded.codigo_tel,
  etiqueta_region = excluded.etiqueta_region, etiqueta_ciudad = excluded.etiqueta_ciudad, orden = excluded.orden;

alter table public.paises enable row level security;
drop policy if exists "paises publicos" on public.paises;
create policy "paises publicos" on public.paises for select to anon, authenticated using (true);
grant select on public.paises to anon, authenticated;

-- ===========================================================================
-- 2) Departamentos (o provincias) de cada país
-- ===========================================================================
alter table public.departamentos add column if not exists pais text not null default 'HN' references public.paises (codigo);
alter table public.departamentos add column if not exists codigo text;
-- El nombre ya no es único en todo el mundo ("La Paz" está en Honduras y en El Salvador): ahora por país
do $$
declare r record;
begin
  for r in select c.conname from pg_constraint c
            where c.conrelid = 'public.departamentos'::regclass and c.contype = 'u'
              and pg_get_constraintdef(c.oid) ilike 'UNIQUE (nombre)%'
  loop
    execute format('alter table public.departamentos drop constraint %I', r.conname);
  end loop;
end $$;
create unique index if not exists departamentos_pais_nombre_key on public.departamentos (pais, public.texto_busqueda(btrim(nombre)));
create unique index if not exists departamentos_codigo_key on public.departamentos (pais, codigo) where codigo is not null;

drop table if exists _deptos;
create temp table _deptos (pais text, codigo text, nombre text);
insert into _deptos (pais, codigo, nombre) values
  ('CR', '1', 'San José'),
  ('CR', '2', 'Alajuela'),
  ('CR', '3', 'Cartago'),
  ('CR', '4', 'Heredia'),
  ('CR', '5', 'Guanacaste'),
  ('CR', '6', 'Puntarenas'),
  ('CR', '7', 'Limón'),
  ('GT', '01', 'Guatemala'),
  ('GT', '02', 'El Progreso'),
  ('GT', '03', 'Sacatepéquez'),
  ('GT', '04', 'Chimaltenango'),
  ('GT', '05', 'Escuintla'),
  ('GT', '06', 'Santa Rosa'),
  ('GT', '07', 'Sololá'),
  ('GT', '08', 'Totonicapán'),
  ('GT', '09', 'Quetzaltenango'),
  ('GT', '10', 'Suchitepéquez'),
  ('GT', '11', 'Retalhuleu'),
  ('GT', '12', 'San Marcos'),
  ('GT', '13', 'Huehuetenango'),
  ('GT', '14', 'Quiché'),
  ('GT', '15', 'Baja Verapaz'),
  ('GT', '16', 'Alta Verapaz'),
  ('GT', '17', 'Petén'),
  ('GT', '18', 'Izabal'),
  ('GT', '19', 'Zacapa'),
  ('GT', '20', 'Chiquimula'),
  ('GT', '21', 'Jalapa'),
  ('GT', '22', 'Jutiapa'),
  ('HN', '01', 'Atlántida'),
  ('HN', '02', 'Colón'),
  ('HN', '03', 'Comayagua'),
  ('HN', '04', 'Copán'),
  ('HN', '05', 'Cortés'),
  ('HN', '06', 'Choluteca'),
  ('HN', '07', 'El Paraíso'),
  ('HN', '08', 'Francisco Morazán'),
  ('HN', '09', 'Gracias a Dios'),
  ('HN', '10', 'Intibucá'),
  ('HN', '11', 'Islas de la Bahía'),
  ('HN', '12', 'La Paz'),
  ('HN', '13', 'Lempira'),
  ('HN', '14', 'Ocotepeque'),
  ('HN', '15', 'Olancho'),
  ('HN', '16', 'Santa Bárbara'),
  ('HN', '17', 'Valle'),
  ('HN', '18', 'Yoro'),
  ('NI', '05', 'Nueva Segovia'),
  ('NI', '10', 'Jinotega'),
  ('NI', '20', 'Madriz'),
  ('NI', '25', 'Estelí'),
  ('NI', '30', 'Chinandega'),
  ('NI', '35', 'León'),
  ('NI', '40', 'Matagalpa'),
  ('NI', '50', 'Boaco'),
  ('NI', '55', 'Managua'),
  ('NI', '60', 'Masaya'),
  ('NI', '65', 'Chontales'),
  ('NI', '70', 'Granada'),
  ('NI', '75', 'Carazo'),
  ('NI', '80', 'Rivas'),
  ('NI', '85', 'Río San Juan'),
  ('NI', '91', 'Región Autónoma de la Costa Caribe Norte'),
  ('NI', '93', 'Región Autónoma de la Costa Caribe Sur'),
  ('SV', '01', 'Ahuachapán'),
  ('SV', '02', 'Santa Ana'),
  ('SV', '03', 'Sonsonate'),
  ('SV', '04', 'Chalatenango'),
  ('SV', '05', 'La Libertad'),
  ('SV', '06', 'San Salvador'),
  ('SV', '07', 'Cuscatlán'),
  ('SV', '08', 'La Paz'),
  ('SV', '09', 'Cabañas'),
  ('SV', '10', 'San Vicente'),
  ('SV', '11', 'Usulután'),
  ('SV', '12', 'San Miguel'),
  ('SV', '13', 'Morazán'),
  ('SV', '14', 'La Unión'),
  ('US', 'AL', 'Alabama'),
  ('US', 'AK', 'Alaska'),
  ('US', 'AZ', 'Arizona'),
  ('US', 'AR', 'Arkansas'),
  ('US', 'CA', 'California'),
  ('US', 'NC', 'Carolina del Norte'),
  ('US', 'SC', 'Carolina del Sur'),
  ('US', 'CO', 'Colorado'),
  ('US', 'CT', 'Connecticut'),
  ('US', 'ND', 'Dakota del Norte'),
  ('US', 'SD', 'Dakota del Sur'),
  ('US', 'DE', 'Delaware'),
  ('US', 'DC', 'Distrito de Columbia'),
  ('US', 'FL', 'Florida'),
  ('US', 'GA', 'Georgia'),
  ('US', 'HI', 'Hawái'),
  ('US', 'ID', 'Idaho'),
  ('US', 'IL', 'Illinois'),
  ('US', 'IN', 'Indiana'),
  ('US', 'IA', 'Iowa'),
  ('US', 'KS', 'Kansas'),
  ('US', 'KY', 'Kentucky'),
  ('US', 'LA', 'Luisiana'),
  ('US', 'ME', 'Maine'),
  ('US', 'MD', 'Maryland'),
  ('US', 'MA', 'Massachusetts'),
  ('US', 'MI', 'Míchigan'),
  ('US', 'MN', 'Minnesota'),
  ('US', 'MS', 'Misisipi'),
  ('US', 'MO', 'Misuri'),
  ('US', 'MT', 'Montana'),
  ('US', 'NE', 'Nebraska'),
  ('US', 'NV', 'Nevada'),
  ('US', 'NH', 'Nuevo Hampshire'),
  ('US', 'NJ', 'Nueva Jersey'),
  ('US', 'NY', 'Nueva York'),
  ('US', 'NM', 'Nuevo México'),
  ('US', 'OH', 'Ohio'),
  ('US', 'OK', 'Oklahoma'),
  ('US', 'OR', 'Oregón'),
  ('US', 'PA', 'Pensilvania'),
  ('US', 'RI', 'Rhode Island'),
  ('US', 'TN', 'Tennessee'),
  ('US', 'TX', 'Texas'),
  ('US', 'UT', 'Utah'),
  ('US', 'VT', 'Vermont'),
  ('US', 'VA', 'Virginia'),
  ('US', 'WV', 'Virginia Occidental'),
  ('US', 'WA', 'Washington'),
  ('US', 'WI', 'Wisconsin'),
  ('US', 'WY', 'Wyoming'),
  ('US', 'PR', 'Puerto Rico')
;

-- Los que ya estaban (Honduras) se reconocen por el nombre y reciben su código
update public.departamentos d set codigo = x.codigo, nombre = x.nombre
  from _deptos x
 where d.pais = x.pais and public.texto_busqueda(btrim(d.nombre)) = public.texto_busqueda(x.nombre)
   and (d.codigo is distinct from x.codigo or d.nombre <> x.nombre);
insert into public.departamentos (pais, codigo, nombre)
select x.pais, x.codigo, x.nombre from _deptos x
 where not exists (select 1 from public.departamentos d
                    where d.pais = x.pais and public.texto_busqueda(btrim(d.nombre)) = public.texto_busqueda(x.nombre));

-- ===========================================================================
-- 3) Municipios (o distritos, o cantones)
-- ===========================================================================
alter table public.municipios add column if not exists codigo text;
alter table public.municipios add column if not exists grupo text;       -- El Salvador: municipio al que pertenece el distrito
alter table public.municipios add column if not exists oficial boolean not null default false;
create unique index if not exists municipios_codigo_key on public.municipios (codigo) where codigo is not null;
create index if not exists municipios_departamento_idx on public.municipios (departamento_id);

drop table if exists _munis;
create temp table _munis (pais text, depto text, codigo text, nombre text, grupo text);
insert into _munis (pais, depto, codigo, nombre, grupo) values
  ('HN', '01', '0101', 'La Ceiba', null),
  ('HN', '01', '0102', 'El Porvenir', null),
  ('HN', '01', '0103', 'Esparta', null),
  ('HN', '01', '0104', 'Jutiapa', null),
  ('HN', '01', '0105', 'La Masica', null),
  ('HN', '01', '0106', 'San Francisco', null),
  ('HN', '01', '0107', 'Tela', null),
  ('HN', '01', '0108', 'Arizona', null),
  ('HN', '02', '0201', 'Trujillo', null),
  ('HN', '02', '0202', 'Balfate', null),
  ('HN', '02', '0203', 'Iriona', null),
  ('HN', '02', '0204', 'Limón', null),
  ('HN', '02', '0205', 'Sabá', null),
  ('HN', '02', '0206', 'Santa Fe', null),
  ('HN', '02', '0207', 'Santa Rosa de Aguán', null),
  ('HN', '02', '0208', 'Sonaguera', null),
  ('HN', '02', '0209', 'Tocoa', null),
  ('HN', '02', '0210', 'Bonito Oriental', null),
  ('HN', '03', '0301', 'Comayagua', null),
  ('HN', '03', '0302', 'Ajuterique', null),
  ('HN', '03', '0303', 'El Rosario', null),
  ('HN', '03', '0304', 'Esquías', null),
  ('HN', '03', '0305', 'Humuya', null),
  ('HN', '03', '0306', 'La Libertad', null),
  ('HN', '03', '0307', 'Lamaní', null),
  ('HN', '03', '0308', 'La Trinidad', null),
  ('HN', '03', '0309', 'Lejamaní', null),
  ('HN', '03', '0310', 'Meámbar', null),
  ('HN', '03', '0311', 'Minas de Oro', null),
  ('HN', '03', '0312', 'Ojos de Agua', null),
  ('HN', '03', '0313', 'San Jerónimo', null),
  ('HN', '03', '0314', 'San José de Comayagua', null),
  ('HN', '03', '0315', 'San José del Potrero', null),
  ('HN', '03', '0316', 'San Luis', null),
  ('HN', '03', '0317', 'San Sebastián', null),
  ('HN', '03', '0318', 'Siguatepeque', null),
  ('HN', '03', '0319', 'Villa de San Antonio', null),
  ('HN', '03', '0320', 'Las Lajas', null),
  ('HN', '03', '0321', 'Taulabé', null),
  ('HN', '04', '0401', 'Santa Rosa de Copán', null),
  ('HN', '04', '0402', 'Cabañas', null),
  ('HN', '04', '0403', 'Concepción', null),
  ('HN', '04', '0404', 'Copán Ruinas', null),
  ('HN', '04', '0405', 'Corquín', null),
  ('HN', '04', '0406', 'Cucuyagua', null),
  ('HN', '04', '0407', 'Dolores', null),
  ('HN', '04', '0408', 'Dulce Nombre', null),
  ('HN', '04', '0409', 'El Paraíso', null),
  ('HN', '04', '0410', 'Florida', null),
  ('HN', '04', '0411', 'La Jigua', null),
  ('HN', '04', '0412', 'La Unión', null),
  ('HN', '04', '0413', 'Nueva Arcadia', null),
  ('HN', '04', '0414', 'San Agustín', null),
  ('HN', '04', '0415', 'San Antonio', null),
  ('HN', '04', '0416', 'San Jerónimo', null),
  ('HN', '04', '0417', 'San José', null),
  ('HN', '04', '0418', 'San Juan de Opoa', null),
  ('HN', '04', '0419', 'San Nicolás', null),
  ('HN', '04', '0420', 'San Pedro de Copán', null),
  ('HN', '04', '0421', 'Santa Rita', null),
  ('HN', '04', '0422', 'Trinidad de Copán', null),
  ('HN', '04', '0423', 'Veracruz', null),
  ('HN', '05', '0501', 'San Pedro Sula', null),
  ('HN', '05', '0502', 'Choloma', null),
  ('HN', '05', '0503', 'Omoa', null),
  ('HN', '05', '0504', 'Pimienta', null),
  ('HN', '05', '0505', 'Potrerillos', null),
  ('HN', '05', '0506', 'Puerto Cortés', null),
  ('HN', '05', '0507', 'San Antonio de Cortés', null),
  ('HN', '05', '0508', 'San Francisco de Yojoa', null),
  ('HN', '05', '0509', 'San Manuel', null),
  ('HN', '05', '0510', 'Santa Cruz de Yojoa', null),
  ('HN', '05', '0511', 'Villanueva', null),
  ('HN', '05', '0512', 'La Lima', null),
  ('HN', '06', '0601', 'Choluteca', null),
  ('HN', '06', '0602', 'Apacilagua', null),
  ('HN', '06', '0603', 'Concepción de María', null),
  ('HN', '06', '0604', 'Duyure', null),
  ('HN', '06', '0605', 'El Corpus', null),
  ('HN', '06', '0606', 'El Triunfo', null),
  ('HN', '06', '0607', 'Marcovia', null),
  ('HN', '06', '0608', 'Morolica', null),
  ('HN', '06', '0609', 'Namasigüe', null),
  ('HN', '06', '0610', 'Orocuina', null),
  ('HN', '06', '0611', 'Pespire', null),
  ('HN', '06', '0612', 'San Antonio de Flores', null),
  ('HN', '06', '0613', 'San Isidro', null),
  ('HN', '06', '0614', 'San José', null),
  ('HN', '06', '0615', 'San Marcos de Colón', null),
  ('HN', '06', '0616', 'Santa Ana de Yusguare', null),
  ('HN', '07', '0701', 'Yuscarán', null),
  ('HN', '07', '0702', 'Alauca', null),
  ('HN', '07', '0703', 'Danlí', null),
  ('HN', '07', '0704', 'El Paraíso', null),
  ('HN', '07', '0705', 'Güinope', null),
  ('HN', '07', '0706', 'Jacaleapa', null),
  ('HN', '07', '0707', 'Liure', null),
  ('HN', '07', '0708', 'Morocelí', null),
  ('HN', '07', '0709', 'Oropolí', null),
  ('HN', '07', '0710', 'Potrerillos', null),
  ('HN', '07', '0711', 'San Antonio de Flores', null),
  ('HN', '07', '0712', 'San Lucas', null),
  ('HN', '07', '0713', 'San Matías', null),
  ('HN', '07', '0714', 'Soledad', null),
  ('HN', '07', '0715', 'Teupasenti', null),
  ('HN', '07', '0716', 'Texíguat', null),
  ('HN', '07', '0717', 'Vado Ancho', null),
  ('HN', '07', '0718', 'Yauyupe', null),
  ('HN', '07', '0719', 'Trojes', null),
  ('HN', '08', '0801', 'Distrito Central', null),
  ('HN', '08', '0802', 'Alubarén', null),
  ('HN', '08', '0803', 'Cedros', null),
  ('HN', '08', '0804', 'Curarén', null),
  ('HN', '08', '0805', 'El Porvenir', null),
  ('HN', '08', '0806', 'Guaimaca', null),
  ('HN', '08', '0807', 'La Libertad', null),
  ('HN', '08', '0808', 'La Venta', null),
  ('HN', '08', '0809', 'Lepaterique', null),
  ('HN', '08', '0810', 'Maraita', null),
  ('HN', '08', '0811', 'Marale', null),
  ('HN', '08', '0812', 'Nueva Armenia', null),
  ('HN', '08', '0813', 'Ojojona', null),
  ('HN', '08', '0814', 'Orica', null),
  ('HN', '08', '0815', 'Reitoca', null),
  ('HN', '08', '0816', 'Sabanagrande', null),
  ('HN', '08', '0817', 'San Antonio de Oriente', null),
  ('HN', '08', '0818', 'San Buenaventura', null),
  ('HN', '08', '0819', 'San Ignacio', null),
  ('HN', '08', '0820', 'San Juan de Flores', null),
  ('HN', '08', '0821', 'San Miguelito', null),
  ('HN', '08', '0822', 'Santa Ana', null),
  ('HN', '08', '0823', 'Santa Lucía', null),
  ('HN', '08', '0824', 'Talanga', null),
  ('HN', '08', '0825', 'Tatumbla', null),
  ('HN', '08', '0826', 'Valle de Ángeles', null),
  ('HN', '08', '0827', 'Villa de San Francisco', null),
  ('HN', '08', '0828', 'Vallecillo', null),
  ('HN', '09', '0901', 'Puerto Lempira', null),
  ('HN', '09', '0902', 'Brus Laguna', null),
  ('HN', '09', '0903', 'Ahuas', null),
  ('HN', '09', '0904', 'Juan Francisco Bulnes', null),
  ('HN', '09', '0905', 'Villeda Morales', null),
  ('HN', '09', '0906', 'Wampusirpi', null),
  ('HN', '10', '1001', 'La Esperanza', null),
  ('HN', '10', '1002', 'Camasca', null),
  ('HN', '10', '1003', 'Colomoncagua', null),
  ('HN', '10', '1004', 'Concepción', null),
  ('HN', '10', '1005', 'Dolores', null),
  ('HN', '10', '1006', 'Intibucá', null),
  ('HN', '10', '1007', 'Jesús de Otoro', null),
  ('HN', '10', '1008', 'Magdalena', null),
  ('HN', '10', '1009', 'Masaguara', null),
  ('HN', '10', '1010', 'San Antonio', null),
  ('HN', '10', '1011', 'San Isidro', null),
  ('HN', '10', '1012', 'San Juan', null),
  ('HN', '10', '1013', 'San Marcos de la Sierra', null),
  ('HN', '10', '1014', 'San Miguelito', null),
  ('HN', '10', '1015', 'Santa Lucía', null),
  ('HN', '10', '1016', 'Yamaranguila', null),
  ('HN', '10', '1017', 'San Francisco de Opalaca', null),
  ('HN', '11', '1101', 'Roatán', null),
  ('HN', '11', '1102', 'Guanaja', null),
  ('HN', '11', '1103', 'José Santos Guardiola', null),
  ('HN', '11', '1104', 'Utila', null),
  ('HN', '12', '1201', 'La Paz', null),
  ('HN', '12', '1202', 'Aguanqueterique', null),
  ('HN', '12', '1203', 'Cabañas', null),
  ('HN', '12', '1204', 'Cane', null),
  ('HN', '12', '1205', 'Chinacla', null),
  ('HN', '12', '1206', 'Guajiquiro', null),
  ('HN', '12', '1207', 'Lauterique', null),
  ('HN', '12', '1208', 'Marcala', null),
  ('HN', '12', '1209', 'Mercedes de Oriente', null),
  ('HN', '12', '1210', 'Opatoro', null),
  ('HN', '12', '1211', 'San Antonio del Norte', null),
  ('HN', '12', '1212', 'San José', null),
  ('HN', '12', '1213', 'San Juan', null),
  ('HN', '12', '1214', 'San Pedro de Tutule', null),
  ('HN', '12', '1215', 'Santa Ana', null),
  ('HN', '12', '1216', 'Santa Elena', null),
  ('HN', '12', '1217', 'Santa María', null),
  ('HN', '12', '1218', 'Santiago Puringla', null),
  ('HN', '12', '1219', 'Yarula', null),
  ('HN', '13', '1301', 'Gracias', null),
  ('HN', '13', '1302', 'Belén', null),
  ('HN', '13', '1303', 'Candelaria', null),
  ('HN', '13', '1304', 'Cololaca', null),
  ('HN', '13', '1305', 'Erandique', null),
  ('HN', '13', '1306', 'Gualcince', null),
  ('HN', '13', '1307', 'Guarita', null),
  ('HN', '13', '1308', 'La Campa', null),
  ('HN', '13', '1309', 'La Iguala', null),
  ('HN', '13', '1310', 'Las Flores', null),
  ('HN', '13', '1311', 'La Unión', null),
  ('HN', '13', '1312', 'La Virtud', null),
  ('HN', '13', '1313', 'Lepaera', null),
  ('HN', '13', '1314', 'Mapulaca', null),
  ('HN', '13', '1315', 'Piraera', null),
  ('HN', '13', '1316', 'San Andrés', null),
  ('HN', '13', '1317', 'San Francisco', null),
  ('HN', '13', '1318', 'San Juan Guarita', null),
  ('HN', '13', '1319', 'San Manuel Colohete', null),
  ('HN', '13', '1320', 'San Rafael', null),
  ('HN', '13', '1321', 'San Sebastián', null),
  ('HN', '13', '1322', 'Santa Cruz', null),
  ('HN', '13', '1323', 'Talgua', null),
  ('HN', '13', '1324', 'Tambla', null),
  ('HN', '13', '1325', 'Tomalá', null),
  ('HN', '13', '1326', 'Valladolid', null),
  ('HN', '13', '1327', 'Virginia', null),
  ('HN', '13', '1328', 'San Marcos de Caiquin', null),
  ('HN', '14', '1401', 'Nueva Ocotepeque', null),
  ('HN', '14', '1402', 'Belén Gualcho', null),
  ('HN', '14', '1403', 'Concepción', null),
  ('HN', '14', '1404', 'Dolores Merendón', null),
  ('HN', '14', '1405', 'Fraternidad', null),
  ('HN', '14', '1406', 'La Encarnación', null),
  ('HN', '14', '1407', 'La Labor', null),
  ('HN', '14', '1408', 'Lucerna', null),
  ('HN', '14', '1409', 'Mercedes', null),
  ('HN', '14', '1410', 'San Fernando', null),
  ('HN', '14', '1411', 'San Francisco del Valle', null),
  ('HN', '14', '1412', 'San Jorge', null),
  ('HN', '14', '1413', 'San Marcos', null),
  ('HN', '14', '1414', 'Santa Fe', null),
  ('HN', '14', '1415', 'Sensenti', null),
  ('HN', '14', '1416', 'Sinuapa', null),
  ('HN', '15', '1501', 'Juticalpa', null),
  ('HN', '15', '1502', 'Campamento', null),
  ('HN', '15', '1503', 'Catacamas', null),
  ('HN', '15', '1504', 'Concordia', null),
  ('HN', '15', '1505', 'Dulce Nombre de Culmí', null),
  ('HN', '15', '1506', 'El Rosario', null),
  ('HN', '15', '1507', 'Esquipulas del Norte', null),
  ('HN', '15', '1508', 'Gualaco', null),
  ('HN', '15', '1509', 'Guarizama', null),
  ('HN', '15', '1510', 'Guata', null),
  ('HN', '15', '1511', 'Guayape', null),
  ('HN', '15', '1512', 'Jano', null),
  ('HN', '15', '1513', 'La Unión', null),
  ('HN', '15', '1514', 'Mangulile', null),
  ('HN', '15', '1515', 'Manto', null),
  ('HN', '15', '1516', 'Salamá', null),
  ('HN', '15', '1517', 'San Esteban', null),
  ('HN', '15', '1518', 'San Francisco de Becerra', null),
  ('HN', '15', '1519', 'San Francisco de La Paz', null),
  ('HN', '15', '1520', 'Santa María del Real', null),
  ('HN', '15', '1521', 'Silca', null),
  ('HN', '15', '1522', 'Yocón', null),
  ('HN', '15', '1523', 'Patuca', null),
  ('HN', '16', '1601', 'Santa Bárbara', null),
  ('HN', '16', '1602', 'Arada', null),
  ('HN', '16', '1603', 'Atima', null),
  ('HN', '16', '1604', 'Azacualpa', null),
  ('HN', '16', '1605', 'Ceguaca', null),
  ('HN', '16', '1606', 'Concepción del Norte', null),
  ('HN', '16', '1607', 'Concepción del Sur', null),
  ('HN', '16', '1608', 'Chinda', null),
  ('HN', '16', '1609', 'El Níspero', null),
  ('HN', '16', '1610', 'Gualala', null),
  ('HN', '16', '1611', 'Ilama', null),
  ('HN', '16', '1612', 'Macuelizo', null),
  ('HN', '16', '1613', 'Naranjito', null),
  ('HN', '16', '1614', 'Nuevo Celilac', null),
  ('HN', '16', '1615', 'Petoa', null),
  ('HN', '16', '1616', 'Protección', null),
  ('HN', '16', '1617', 'Quimistán', null),
  ('HN', '16', '1618', 'San Francisco de Ojuera', null),
  ('HN', '16', '1619', 'San José de Colinas', null),
  ('HN', '16', '1620', 'San Luis', null),
  ('HN', '16', '1621', 'San Marcos', null),
  ('HN', '16', '1622', 'San Nicolás', null),
  ('HN', '16', '1623', 'San Pedro Zacapa', null),
  ('HN', '16', '1624', 'Santa Rita', null),
  ('HN', '16', '1625', 'San Vicente Centenario', null),
  ('HN', '16', '1626', 'Trinidad', null),
  ('HN', '16', '1627', 'Las Vegas', null),
  ('HN', '16', '1628', 'Nueva Frontera', null),
  ('HN', '17', '1701', 'Nacaome', null),
  ('HN', '17', '1702', 'Alianza', null),
  ('HN', '17', '1703', 'Amapala', null),
  ('HN', '17', '1704', 'Aramecina', null),
  ('HN', '17', '1705', 'Caridad', null),
  ('HN', '17', '1706', 'Goascorán', null),
  ('HN', '17', '1707', 'Langue', null),
  ('HN', '17', '1708', 'San Francisco de Coray', null),
  ('HN', '17', '1709', 'San Lorenzo', null),
  ('HN', '18', '1801', 'Yoro', null),
  ('HN', '18', '1802', 'Arenal', null),
  ('HN', '18', '1803', 'El Negrito', null),
  ('HN', '18', '1804', 'El Progreso', null),
  ('HN', '18', '1805', 'Jocón', null),
  ('HN', '18', '1806', 'Morazán', null),
  ('HN', '18', '1807', 'Olanchito', null),
  ('HN', '18', '1808', 'Santa Rita', null),
  ('HN', '18', '1809', 'Sulaco', null),
  ('HN', '18', '1810', 'Victoria', null),
  ('HN', '18', '1811', 'Yorito', null),
  ('GT', '01', '101', 'Guatemala', null),
  ('GT', '01', '102', 'Santa Catarina Pinula', null),
  ('GT', '01', '103', 'San José Pinula', null),
  ('GT', '01', '104', 'San José del Golfo', null),
  ('GT', '01', '105', 'Palencia', null),
  ('GT', '01', '106', 'Chinautla', null),
  ('GT', '01', '107', 'San Pedro Ayampuc', null),
  ('GT', '01', '108', 'Mixco', null),
  ('GT', '01', '109', 'San Pedro Sacatepéquez', null),
  ('GT', '01', '110', 'San Juan Sacatepéquez', null),
  ('GT', '01', '111', 'San Raymundo', null),
  ('GT', '01', '112', 'Chuarrancho', null),
  ('GT', '01', '113', 'Fraijanes', null),
  ('GT', '01', '114', 'Amatitlán', null),
  ('GT', '01', '115', 'Villa Nueva', null),
  ('GT', '01', '116', 'Villa Canales', null),
  ('GT', '01', '117', 'Petapa', null),
  ('GT', '02', '201', 'Guastatoya', null),
  ('GT', '02', '202', 'Morazán', null),
  ('GT', '02', '203', 'San Agustín Acasaguastlán', null),
  ('GT', '02', '204', 'San Cristóbal Acasaguastlán', null),
  ('GT', '02', '205', 'El Jícaro', null),
  ('GT', '02', '206', 'Sanarate', null),
  ('GT', '02', '207', 'Sansare', null),
  ('GT', '02', '208', 'San Antonio La Paz', null),
  ('GT', '03', '301', 'Antigua Guatemala', null),
  ('GT', '03', '302', 'Jocotenango', null),
  ('GT', '03', '303', 'Pastores', null),
  ('GT', '03', '304', 'Sumpango', null),
  ('GT', '03', '305', 'Santo Domingo Xenacoj', null),
  ('GT', '03', '306', 'Santiago Sacatepéquez', null),
  ('GT', '03', '307', 'San Bartolomé Milpas Altas', null),
  ('GT', '03', '308', 'San Lucas Sacatepéquez', null),
  ('GT', '03', '309', 'Santa Lucía Milpas Altas', null),
  ('GT', '03', '310', 'Magdalena Milpas Altas', null),
  ('GT', '03', '311', 'Santa María de Jesús', null),
  ('GT', '03', '312', 'Ciudad Vieja', null),
  ('GT', '03', '313', 'San Miguel Dueñas', null),
  ('GT', '03', '314', 'Alotenango', null),
  ('GT', '03', '315', 'San Antonio Aguas Calientes', null),
  ('GT', '03', '316', 'Santa Catarina Barahona', null),
  ('GT', '04', '401', 'Chimaltenango', null),
  ('GT', '04', '402', 'San José Poaquil', null),
  ('GT', '04', '403', 'San Martín Jilotepeque', null),
  ('GT', '04', '404', 'Comalapa', null),
  ('GT', '04', '405', 'Santa Apolonia', null),
  ('GT', '04', '406', 'Tecpán Guatemala', null),
  ('GT', '04', '407', 'Patzún', null),
  ('GT', '04', '408', 'Pochuta', null),
  ('GT', '04', '409', 'Patzicía', null),
  ('GT', '04', '410', 'Santa Cruz Balanyá', null),
  ('GT', '04', '411', 'Acatenango', null),
  ('GT', '04', '412', 'Yepocapa', null),
  ('GT', '04', '413', 'San Andrés Itzapa', null),
  ('GT', '04', '414', 'Parramos', null),
  ('GT', '04', '415', 'Zaragoza', null),
  ('GT', '04', '416', 'El Tejar', null),
  ('GT', '05', '501', 'Escuintla', null),
  ('GT', '05', '502', 'Santa Lucía Cotzumalguapa', null),
  ('GT', '05', '503', 'La Democracia', null),
  ('GT', '05', '504', 'Siquinalá', null),
  ('GT', '05', '505', 'Masagua', null),
  ('GT', '05', '506', 'Tiquisate', null),
  ('GT', '05', '507', 'La Gomera', null),
  ('GT', '05', '508', 'Guanagazapa', null),
  ('GT', '05', '509', 'San José', null),
  ('GT', '05', '510', 'Iztapa', null),
  ('GT', '05', '511', 'Palín', null),
  ('GT', '05', '512', 'San Vicente Pacaya', null),
  ('GT', '05', '513', 'Nueva Concepción', null),
  ('GT', '05', '514', 'Sipacate', null),
  ('GT', '06', '601', 'Cuilapa', null),
  ('GT', '06', '602', 'Barberena', null),
  ('GT', '06', '603', 'Santa Rosa de Lima', null),
  ('GT', '06', '604', 'Casillas', null),
  ('GT', '06', '605', 'San Rafael Las Flores', null),
  ('GT', '06', '606', 'Oratorio', null),
  ('GT', '06', '607', 'San Juan Tecuaco', null),
  ('GT', '06', '608', 'Chiquimulilla', null),
  ('GT', '06', '609', 'Taxisco', null),
  ('GT', '06', '610', 'Santa María Ixhuatán', null),
  ('GT', '06', '611', 'Guazacapán', null),
  ('GT', '06', '612', 'Santa Cruz Naranjo', null),
  ('GT', '06', '613', 'Pueblo Nuevo Viñas', null),
  ('GT', '06', '614', 'Nueva Santa Rosa', null),
  ('GT', '07', '701', 'Sololá', null),
  ('GT', '07', '702', 'San José Chacayá', null),
  ('GT', '07', '703', 'Santa María Visitación', null),
  ('GT', '07', '704', 'Santa Lucía Utatlán', null),
  ('GT', '07', '705', 'Nahualá', null),
  ('GT', '07', '706', 'Santa Catarina Ixtahuacán', null),
  ('GT', '07', '707', 'Santa Clara La Laguna', null),
  ('GT', '07', '708', 'Concepción', null),
  ('GT', '07', '709', 'San Andrés Semetabaj', null),
  ('GT', '07', '710', 'Panajachel', null),
  ('GT', '07', '711', 'Santa Catarina Palopó', null),
  ('GT', '07', '712', 'San Antonio Palopó', null),
  ('GT', '07', '713', 'San Lucas Tolimán', null),
  ('GT', '07', '714', 'Santa Cruz La Laguna', null),
  ('GT', '07', '715', 'San Pablo La Laguna', null),
  ('GT', '07', '716', 'San Marcos La Laguna', null),
  ('GT', '07', '717', 'San Juan La Laguna', null),
  ('GT', '07', '718', 'San Pedro La Laguna', null),
  ('GT', '07', '719', 'Santiago Atitlán', null),
  ('GT', '08', '801', 'Totonicapán', null),
  ('GT', '08', '802', 'San Cristóbal Totonicapán', null),
  ('GT', '08', '803', 'San Francisco El Alto', null),
  ('GT', '08', '804', 'San Andrés Xecul', null),
  ('GT', '08', '805', 'Momostenango', null),
  ('GT', '08', '806', 'Santa María Chiquimula', null),
  ('GT', '08', '807', 'Santa Lucía La Reforma', null),
  ('GT', '08', '808', 'San Bartolo Aguas Calientes', null),
  ('GT', '09', '901', 'Quetzaltenango', null),
  ('GT', '09', '902', 'Salcajá', null),
  ('GT', '09', '903', 'Olintepeque', null),
  ('GT', '09', '904', 'San Carlos Sija', null),
  ('GT', '09', '905', 'Sibilia', null),
  ('GT', '09', '906', 'Cabricán', null),
  ('GT', '09', '907', 'Cajolá', null),
  ('GT', '09', '908', 'San Miguel Sigüilá', null),
  ('GT', '09', '909', 'San Juan Ostuncalco', null),
  ('GT', '09', '910', 'San Mateo', null),
  ('GT', '09', '911', 'Concepción Chiquirichapa', null),
  ('GT', '09', '912', 'San Martín Sacatepéquez', null),
  ('GT', '09', '913', 'Almolonga', null),
  ('GT', '09', '914', 'Cantel', null),
  ('GT', '09', '915', 'Huitán', null),
  ('GT', '09', '916', 'Zunil', null),
  ('GT', '09', '917', 'Colomba', null),
  ('GT', '09', '918', 'San Francisco La Unión', null),
  ('GT', '09', '919', 'El Palmar', null),
  ('GT', '09', '920', 'Coatepeque', null),
  ('GT', '09', '921', 'Génova', null),
  ('GT', '09', '922', 'Flores Costa Cuca', null),
  ('GT', '09', '923', 'La Esperanza', null),
  ('GT', '09', '924', 'Palestina de los Altos', null),
  ('GT', '10', '1001', 'Mazatenango', null),
  ('GT', '10', '1002', 'Cuyotenango', null),
  ('GT', '10', '1003', 'San Francisco Zapotitlán', null),
  ('GT', '10', '1004', 'San Bernardino', null),
  ('GT', '10', '1005', 'San José El Ídolo', null),
  ('GT', '10', '1006', 'Santo Domingo Suchitepéquez', null),
  ('GT', '10', '1007', 'San Lorenzo', null),
  ('GT', '10', '1008', 'Samayac', null),
  ('GT', '10', '1009', 'San Pablo Jocopilas', null),
  ('GT', '10', '1010', 'San Antonio Suchitepéquez', null),
  ('GT', '10', '1011', 'San Miguel Panán', null),
  ('GT', '10', '1012', 'San Gabriel', null),
  ('GT', '10', '1013', 'Chicacao', null),
  ('GT', '10', '1014', 'Patulul', null),
  ('GT', '10', '1015', 'Santa Bárbara', null),
  ('GT', '10', '1016', 'San Juan Bautista', null),
  ('GT', '10', '1017', 'Santo Tomás La Unión', null),
  ('GT', '10', '1018', 'Zunilito', null),
  ('GT', '10', '1019', 'Pueblo Nuevo', null),
  ('GT', '10', '1020', 'Río Bravo', null),
  ('GT', '10', '1021', 'La Máquina', null),
  ('GT', '11', '1101', 'Retalhuleu', null),
  ('GT', '11', '1102', 'San Sebastián', null),
  ('GT', '11', '1103', 'Santa Cruz Muluá', null),
  ('GT', '11', '1104', 'San Martín Zapotitlán', null),
  ('GT', '11', '1105', 'San Felipe', null),
  ('GT', '11', '1106', 'San Andrés Villa Seca', null),
  ('GT', '11', '1107', 'Champerico', null),
  ('GT', '11', '1108', 'Nuevo San Carlos', null),
  ('GT', '11', '1109', 'El Asintal', null),
  ('GT', '12', '1201', 'San Marcos', null),
  ('GT', '12', '1202', 'San Pedro Sacatepéquez', null),
  ('GT', '12', '1203', 'San Antonio Sacatepéquez', null),
  ('GT', '12', '1204', 'Comitancillo', null),
  ('GT', '12', '1205', 'San Miguel Ixtahuacán', null),
  ('GT', '12', '1206', 'Concepción Tutuapa', null),
  ('GT', '12', '1207', 'Tacaná', null),
  ('GT', '12', '1208', 'Sibinal', null),
  ('GT', '12', '1209', 'Tajumulco', null),
  ('GT', '12', '1210', 'Tejutla', null),
  ('GT', '12', '1211', 'San Rafael Pie de la Cuesta', null),
  ('GT', '12', '1212', 'Nuevo Progreso', null),
  ('GT', '12', '1213', 'El Tumbador', null),
  ('GT', '12', '1214', 'El Rodeo', null),
  ('GT', '12', '1215', 'Malacatán', null),
  ('GT', '12', '1216', 'Catarina', null),
  ('GT', '12', '1217', 'Ayutla', null),
  ('GT', '12', '1218', 'Ocós', null),
  ('GT', '12', '1219', 'San Pablo', null),
  ('GT', '12', '1220', 'El Quetzal', null),
  ('GT', '12', '1221', 'La Reforma', null),
  ('GT', '12', '1222', 'Pajapita', null),
  ('GT', '12', '1223', 'Ixchiguán', null),
  ('GT', '12', '1224', 'San José Ojetenam', null),
  ('GT', '12', '1225', 'San Cristóbal Cucho', null),
  ('GT', '12', '1226', 'Sipacapa', null),
  ('GT', '12', '1227', 'Esquipulas Palo Gordo', null),
  ('GT', '12', '1228', 'Río Blanco', null),
  ('GT', '12', '1229', 'San Lorenzo', null),
  ('GT', '12', '1230', 'La Blanca', null),
  ('GT', '13', '1301', 'Huehuetenango', null),
  ('GT', '13', '1302', 'Chiantla', null),
  ('GT', '13', '1303', 'Malacatancito', null),
  ('GT', '13', '1304', 'Cuilco', null),
  ('GT', '13', '1305', 'Nentón', null),
  ('GT', '13', '1306', 'San Pedro Necta', null),
  ('GT', '13', '1307', 'Jacaltenango', null),
  ('GT', '13', '1308', 'San Pedro Soloma', null),
  ('GT', '13', '1309', 'San Ildefonso Ixtahuacán', null),
  ('GT', '13', '1310', 'Santa Bárbara', null),
  ('GT', '13', '1311', 'La Libertad', null),
  ('GT', '13', '1312', 'La Democracia', null),
  ('GT', '13', '1313', 'San Miguel Acatán', null),
  ('GT', '13', '1314', 'San Rafael La Independencia', null),
  ('GT', '13', '1315', 'Todos Santos Cuchumatán', null),
  ('GT', '13', '1316', 'San Juan Atitán', null),
  ('GT', '13', '1317', 'Santa Eulalia', null),
  ('GT', '13', '1318', 'San Mateo Ixtatán', null),
  ('GT', '13', '1319', 'Colotenango', null),
  ('GT', '13', '1320', 'San Sebastián Huehuetenango', null),
  ('GT', '13', '1321', 'Tectitán', null),
  ('GT', '13', '1322', 'Concepción Huista', null),
  ('GT', '13', '1323', 'San Juan Ixcoy', null),
  ('GT', '13', '1324', 'San Antonio Huista', null),
  ('GT', '13', '1325', 'San Sebastián Coatán', null),
  ('GT', '13', '1326', 'Barillas', null),
  ('GT', '13', '1327', 'Aguacatán', null),
  ('GT', '13', '1328', 'San Rafael Petzal', null),
  ('GT', '13', '1329', 'San Gaspar Ixchil', null),
  ('GT', '13', '1330', 'Santiago Chimaltenango', null),
  ('GT', '13', '1331', 'Santa Ana Huista', null),
  ('GT', '13', '1332', 'Unión Cantinil', null),
  ('GT', '13', '1333', 'Petatán', null),
  ('GT', '14', '1401', 'Santa Cruz del Quiché', null),
  ('GT', '14', '1402', 'Chiché', null),
  ('GT', '14', '1403', 'Chinique', null),
  ('GT', '14', '1404', 'Zacualpa', null),
  ('GT', '14', '1405', 'Chajul', null),
  ('GT', '14', '1406', 'Chichicastenango', null),
  ('GT', '14', '1407', 'Patzité', null),
  ('GT', '14', '1408', 'San Antonio Ilotenango', null),
  ('GT', '14', '1409', 'San Pedro Jocopilas', null),
  ('GT', '14', '1410', 'Cunén', null),
  ('GT', '14', '1411', 'San Juan Cotzal', null),
  ('GT', '14', '1412', 'Joyabaj', null),
  ('GT', '14', '1413', 'Nebaj', null),
  ('GT', '14', '1414', 'San Andrés Sajcabajá', null),
  ('GT', '14', '1415', 'Uspantán', null),
  ('GT', '14', '1416', 'Sacapulas', null),
  ('GT', '14', '1417', 'San Bartolomé Jocotenango', null),
  ('GT', '14', '1418', 'Canillá', null),
  ('GT', '14', '1419', 'Chicamán', null),
  ('GT', '14', '1420', 'Ixcán', null),
  ('GT', '14', '1421', 'Pachalum', null),
  ('GT', '15', '1501', 'Salamá', null),
  ('GT', '15', '1502', 'San Miguel Chicaj', null),
  ('GT', '15', '1503', 'Rabinal', null),
  ('GT', '15', '1504', 'Cubulco', null),
  ('GT', '15', '1505', 'Granados', null),
  ('GT', '15', '1506', 'El Chol', null),
  ('GT', '15', '1507', 'San Jerónimo', null),
  ('GT', '15', '1508', 'Purulhá', null),
  ('GT', '16', '1601', 'Cobán', null),
  ('GT', '16', '1602', 'Santa Cruz Verapaz', null),
  ('GT', '16', '1603', 'San Cristóbal Verapaz', null),
  ('GT', '16', '1604', 'Tactic', null),
  ('GT', '16', '1605', 'Tamahú', null),
  ('GT', '16', '1606', 'Tucurú', null),
  ('GT', '16', '1607', 'Panzós', null),
  ('GT', '16', '1608', 'Senahú', null),
  ('GT', '16', '1609', 'San Pedro Carchá', null),
  ('GT', '16', '1610', 'San Juan Chamelco', null),
  ('GT', '16', '1611', 'Lanquín', null),
  ('GT', '16', '1612', 'Cahabón', null),
  ('GT', '16', '1613', 'Chisec', null),
  ('GT', '16', '1614', 'Chahal', null),
  ('GT', '16', '1615', 'Fray Bartolomé de las Casas', null),
  ('GT', '16', '1616', 'Santa Catarina La Tinta', null),
  ('GT', '16', '1617', 'Raxruhá', null),
  ('GT', '17', '1701', 'Flores', null),
  ('GT', '17', '1702', 'San José', null),
  ('GT', '17', '1703', 'San Benito', null),
  ('GT', '17', '1704', 'San Andrés', null),
  ('GT', '17', '1705', 'La Libertad', null),
  ('GT', '17', '1706', 'San Francisco', null),
  ('GT', '17', '1707', 'Santa Ana', null),
  ('GT', '17', '1708', 'Dolores', null),
  ('GT', '17', '1709', 'San Luis', null),
  ('GT', '17', '1710', 'Sayaxché', null),
  ('GT', '17', '1711', 'Melchor de Mencos', null),
  ('GT', '17', '1712', 'Poptún', null),
  ('GT', '17', '1713', 'Las Cruces', null),
  ('GT', '17', '1714', 'El Chal', null),
  ('GT', '18', '1801', 'Puerto Barrios', null),
  ('GT', '18', '1802', 'Lívingston', null),
  ('GT', '18', '1803', 'El Estor', null),
  ('GT', '18', '1804', 'Morales', null),
  ('GT', '18', '1805', 'Los Amates', null),
  ('GT', '19', '1901', 'Zacapa', null),
  ('GT', '19', '1902', 'Estanzuela', null),
  ('GT', '19', '1903', 'Río Hondo', null),
  ('GT', '19', '1904', 'Gualán', null),
  ('GT', '19', '1905', 'Teculután', null),
  ('GT', '19', '1906', 'Usumatlán', null),
  ('GT', '19', '1907', 'Cabañas', null),
  ('GT', '19', '1908', 'San Diego', null),
  ('GT', '19', '1909', 'La Unión', null),
  ('GT', '19', '1910', 'Huité', null),
  ('GT', '19', '1911', 'San Jorge', null),
  ('GT', '20', '2001', 'Chiquimula', null),
  ('GT', '20', '2002', 'San José La Arada', null),
  ('GT', '20', '2003', 'San Juan Ermita', null),
  ('GT', '20', '2004', 'Jocotán', null),
  ('GT', '20', '2005', 'Camotán', null),
  ('GT', '20', '2006', 'Olopa', null),
  ('GT', '20', '2007', 'Esquipulas', null),
  ('GT', '20', '2008', 'Concepción Las Minas', null),
  ('GT', '20', '2009', 'Quezaltepeque', null),
  ('GT', '20', '2010', 'San Jacinto', null),
  ('GT', '20', '2011', 'Ipala', null),
  ('GT', '21', '2101', 'Jalapa', null),
  ('GT', '21', '2102', 'San Pedro Pinula', null),
  ('GT', '21', '2103', 'San Luis Jilotepeque', null),
  ('GT', '21', '2104', 'San Manuel Chaparrón', null),
  ('GT', '21', '2105', 'San Carlos Alzatate', null),
  ('GT', '21', '2106', 'Monjas', null),
  ('GT', '21', '2107', 'Mataquescuintla', null),
  ('GT', '22', '2201', 'Jutiapa', null),
  ('GT', '22', '2202', 'El Progreso', null),
  ('GT', '22', '2203', 'Santa Catarina Mita', null),
  ('GT', '22', '2204', 'Agua Blanca', null),
  ('GT', '22', '2205', 'Asunción Mita', null),
  ('GT', '22', '2206', 'Yupiltepeque', null),
  ('GT', '22', '2207', 'Atescatempa', null),
  ('GT', '22', '2208', 'Jerez', null),
  ('GT', '22', '2209', 'El Adelanto', null),
  ('GT', '22', '2210', 'Zapotitlán', null),
  ('GT', '22', '2211', 'Comapa', null),
  ('GT', '22', '2212', 'Jalpatagua', null),
  ('GT', '22', '2213', 'Conguaco', null),
  ('GT', '22', '2214', 'Moyuta', null),
  ('GT', '22', '2215', 'Pasaco', null),
  ('GT', '22', '2216', 'San José Acatempa', null),
  ('GT', '22', '2217', 'Quesada', null),
  ('SV', '01', '0101', 'Ahuachapán', 'Ahuachapán Centro'),
  ('SV', '01', '0102', 'Apaneca', 'Ahuachapán Centro'),
  ('SV', '01', '0103', 'Atiquizaya', 'Ahuachapán Norte'),
  ('SV', '01', '0104', 'Concepción de Ataco', 'Ahuachapán Centro'),
  ('SV', '01', '0105', 'El Refugio', 'Ahuachapán Norte'),
  ('SV', '01', '0106', 'Guaymango', 'Ahuachapán Sur'),
  ('SV', '01', '0107', 'Jujutla', 'Ahuachapán Sur'),
  ('SV', '01', '0108', 'San Francisco Menéndez', 'Ahuachapán Sur'),
  ('SV', '01', '0109', 'San Lorenzo', 'Ahuachapán Norte'),
  ('SV', '01', '0110', 'San Pedro Puxtla', 'Ahuachapán Sur'),
  ('SV', '01', '0111', 'Tacuba', 'Ahuachapán Centro'),
  ('SV', '01', '0112', 'Turín', 'Ahuachapán Norte'),
  ('SV', '02', '0201', 'Candelaria de la Frontera', 'Santa Ana Oeste'),
  ('SV', '02', '0202', 'Coatepeque', 'Santa Ana Este'),
  ('SV', '02', '0203', 'Chalchuapa', 'Santa Ana Oeste'),
  ('SV', '02', '0204', 'El Congo', 'Santa Ana Este'),
  ('SV', '02', '0205', 'El Porvenir', 'Santa Ana Oeste'),
  ('SV', '02', '0206', 'Masahuat', 'Santa Ana Norte'),
  ('SV', '02', '0207', 'Metapán', 'Santa Ana Norte'),
  ('SV', '02', '0208', 'San Antonio Pajonal', 'Santa Ana Oeste'),
  ('SV', '02', '0209', 'San Sebastián Salitrillo', 'Santa Ana Oeste'),
  ('SV', '02', '0210', 'Santa Ana', 'Santa Ana Centro'),
  ('SV', '02', '0211', 'Santa Rosa Guachipilín', 'Santa Ana Norte'),
  ('SV', '02', '0212', 'Santiago de La Frontera', 'Santa Ana Oeste'),
  ('SV', '02', '0213', 'Texistepeque', 'Santa Ana Norte'),
  ('SV', '03', '0301', 'Acajutla', 'Sonsonate Oeste'),
  ('SV', '03', '0302', 'Armenia', 'Sonsonate Este'),
  ('SV', '03', '0303', 'Caluco', 'Sonsonate Este'),
  ('SV', '03', '0304', 'Cuisnahuat', 'Sonsonate Este'),
  ('SV', '03', '0305', 'Santa Isabel Ishuatán', 'Sonsonate Este'),
  ('SV', '03', '0306', 'Izalco', 'Sonsonate Este'),
  ('SV', '03', '0307', 'Juayúa', 'Sonsonate Norte'),
  ('SV', '03', '0308', 'Nahuizalco', 'Sonsonate Norte'),
  ('SV', '03', '0309', 'Nahulingo', 'Sonsonate Centro'),
  ('SV', '03', '0310', 'Salcoatitán', 'Sonsonate Norte'),
  ('SV', '03', '0311', 'San Antonio del Monte', 'Sonsonate Centro'),
  ('SV', '03', '0312', 'San Julián', 'Sonsonate Este'),
  ('SV', '03', '0313', 'Santa Catarina Masahuat', 'Sonsonate Norte'),
  ('SV', '03', '0314', 'Santo Domingo de Guzmán', 'Sonsonate Centro'),
  ('SV', '03', '0315', 'Sonsonate', 'Sonsonate Centro'),
  ('SV', '03', '0316', 'Sonzacate', 'Sonsonate Centro'),
  ('SV', '04', '0401', 'Agua Caliente', 'Chalatenango Centro'),
  ('SV', '04', '0402', 'Arcatao', 'Chalatenango Sur'),
  ('SV', '04', '0403', 'Azacualpa', 'Chalatenango Sur'),
  ('SV', '04', '0404', 'Citalá', 'Chalatenango Norte'),
  ('SV', '04', '0405', 'Comalapa', 'Chalatenango Sur'),
  ('SV', '04', '0406', 'Concepción Quezaltepeque', 'Chalatenango Sur'),
  ('SV', '04', '0407', 'Chalatenango', 'Chalatenango Sur'),
  ('SV', '04', '0408', 'Dulce Nombre de María', 'Chalatenango Centro'),
  ('SV', '04', '0409', 'El Carrizal', 'Chalatenango Sur'),
  ('SV', '04', '0410', 'El Paraíso', 'Chalatenango Centro'),
  ('SV', '04', '0411', 'La Laguna', 'Chalatenango Sur'),
  ('SV', '04', '0412', 'La Palma', 'Chalatenango Norte'),
  ('SV', '04', '0413', 'La Reina', 'Chalatenango Centro'),
  ('SV', '04', '0414', 'Las Vueltas', 'Chalatenango Sur'),
  ('SV', '04', '0415', 'Nombre de Jesús', 'Chalatenango Sur'),
  ('SV', '04', '0416', 'Nueva Concepción', 'Chalatenango Centro'),
  ('SV', '04', '0417', 'Nueva Trinidad', 'Chalatenango Sur'),
  ('SV', '04', '0418', 'Ojos de Agua', 'Chalatenango Sur'),
  ('SV', '04', '0419', 'Potonico', 'Chalatenango Sur'),
  ('SV', '04', '0420', 'San Antonio de La Cruz', 'Chalatenango Sur'),
  ('SV', '04', '0421', 'San Antonio Los Ranchos', 'Chalatenango Sur'),
  ('SV', '04', '0422', 'San Fernando', 'Chalatenango Centro'),
  ('SV', '04', '0423', 'San Francisco Lempa', 'Chalatenango Sur'),
  ('SV', '04', '0424', 'San Francisco Morazán', 'Chalatenango Centro'),
  ('SV', '04', '0425', 'San Ignacio', 'Chalatenango Norte'),
  ('SV', '04', '0426', 'San Isidro Labrador', 'Chalatenango Sur'),
  ('SV', '04', '0427', 'San José Cancasque', 'Chalatenango Sur'),
  ('SV', '04', '0428', 'San José Las Flores', 'Chalatenango Sur'),
  ('SV', '04', '0429', 'San Luis del Carmen', 'Chalatenango Sur'),
  ('SV', '04', '0430', 'San Miguel de Mercedes', 'Chalatenango Sur'),
  ('SV', '04', '0431', 'San Rafael', 'Chalatenango Centro'),
  ('SV', '04', '0432', 'Santa Rita', 'Chalatenango Centro'),
  ('SV', '04', '0433', 'Tejutla', 'Chalatenango Centro'),
  ('SV', '05', '0501', 'Antiguo Cuscatlán', 'La Libertad Este'),
  ('SV', '05', '0502', 'Ciudad Arce', 'La Libertad Centro'),
  ('SV', '05', '0503', 'Colón', 'La Libertad Oeste'),
  ('SV', '05', '0504', 'Comasagua', 'La Libertad Sur'),
  ('SV', '05', '0505', 'Chiltiupán', 'La Libertad Costa'),
  ('SV', '05', '0506', 'Huizúcar', 'La Libertad Este'),
  ('SV', '05', '0507', 'Jayaque', 'La Libertad Oeste'),
  ('SV', '05', '0508', 'Jicalapa', 'La Libertad Costa'),
  ('SV', '05', '0509', 'La Libertad', 'La Libertad Costa'),
  ('SV', '05', '0510', 'Nuevo Cuscatlán', 'La Libertad Este'),
  ('SV', '05', '0511', 'Santa Tecla', 'La Libertad Sur'),
  ('SV', '05', '0512', 'Quezaltepeque', 'La Libertad Norte'),
  ('SV', '05', '0513', 'Sacacoyo', 'La Libertad Oeste'),
  ('SV', '05', '0514', 'San José Villanueva', 'La Libertad Este'),
  ('SV', '05', '0515', 'San Juan Opico', 'La Libertad Centro'),
  ('SV', '05', '0516', 'San Matías', 'La Libertad Norte'),
  ('SV', '05', '0517', 'San Pablo Tacachico', 'La Libertad Norte'),
  ('SV', '05', '0518', 'Tamanique', 'La Libertad Costa'),
  ('SV', '05', '0519', 'Talnique', 'La Libertad Oeste'),
  ('SV', '05', '0520', 'Teotepeque', 'La Libertad Costa'),
  ('SV', '05', '0521', 'Tepecoyo', 'La Libertad Oeste'),
  ('SV', '05', '0522', 'Zaragoza', 'La Libertad Este'),
  ('SV', '06', '0601', 'Aguilares', 'San Salvador Norte'),
  ('SV', '06', '0602', 'Apopa', 'San Salvador Oeste'),
  ('SV', '06', '0603', 'Ayutuxtepeque', 'San Salvador Centro'),
  ('SV', '06', '0604', 'Cuscatancingo', 'San Salvador Centro'),
  ('SV', '06', '0605', 'El Paisnal', 'San Salvador Norte'),
  ('SV', '06', '0606', 'Guazapa', 'San Salvador Norte'),
  ('SV', '06', '0607', 'Ilopango', 'San Salvador Este'),
  ('SV', '06', '0608', 'Mejicanos', 'San Salvador Centro'),
  ('SV', '06', '0609', 'Nejapa', 'San Salvador Oeste'),
  ('SV', '06', '0610', 'Panchimalco', 'San Salvador Sur'),
  ('SV', '06', '0611', 'Rosario de Mora', 'San Salvador Sur'),
  ('SV', '06', '0612', 'San Marcos', 'San Salvador Sur'),
  ('SV', '06', '0613', 'San Martín', 'San Salvador Este'),
  ('SV', '06', '0614', 'San Salvador', 'San Salvador Centro'),
  ('SV', '06', '0615', 'Santiago Texacuangos', 'San Salvador Sur'),
  ('SV', '06', '0616', 'Santo Tomás', 'San Salvador Sur'),
  ('SV', '06', '0617', 'Soyapango', 'San Salvador Este'),
  ('SV', '06', '0618', 'Tonacatepeque', 'San Salvador Este'),
  ('SV', '06', '0619', 'Ciudad Delgado', 'San Salvador Centro'),
  ('SV', '07', '0701', 'Candelaria', 'Cuscatlán Sur'),
  ('SV', '07', '0702', 'Cojutepeque', 'Cuscatlán Sur'),
  ('SV', '07', '0703', 'El Carmen', 'Cuscatlán Sur'),
  ('SV', '07', '0704', 'El Rosario', 'Cuscatlán Sur'),
  ('SV', '07', '0705', 'Monte San Juan', 'Cuscatlán Sur'),
  ('SV', '07', '0706', 'Oratorio de Concepción', 'Cuscatlán Norte'),
  ('SV', '07', '0707', 'San Bartolomé Perulapía', 'Cuscatlán Norte'),
  ('SV', '07', '0708', 'San Cristóbal', 'Cuscatlán Sur'),
  ('SV', '07', '0709', 'San José Guayabal', 'Cuscatlán Norte'),
  ('SV', '07', '0710', 'San Pedro Perulapán', 'Cuscatlán Norte'),
  ('SV', '07', '0711', 'San Rafael Cedros', 'Cuscatlán Sur'),
  ('SV', '07', '0712', 'San Ramón', 'Cuscatlán Sur'),
  ('SV', '07', '0713', 'Santa Cruz Analquito', 'Cuscatlán Sur'),
  ('SV', '07', '0714', 'Santa Cruz Michapa', 'Cuscatlán Sur'),
  ('SV', '07', '0715', 'Suchitoto', 'Cuscatlán Norte'),
  ('SV', '07', '0716', 'Tenancingo', 'Cuscatlán Sur'),
  ('SV', '08', '0801', 'Cuyultitán', 'La Paz Oeste'),
  ('SV', '08', '0802', 'El Rosario', 'La Paz Centro'),
  ('SV', '08', '0803', 'Jerusalén', 'La Paz Centro'),
  ('SV', '08', '0804', 'Mercedes La Ceiba', 'La Paz Centro'),
  ('SV', '08', '0805', 'Olocuilta', 'La Paz Oeste'),
  ('SV', '08', '0806', 'Paraíso de Osorio', 'La Paz Centro'),
  ('SV', '08', '0807', 'San Antonio Masahuat', 'La Paz Centro'),
  ('SV', '08', '0808', 'San Emigdio', 'La Paz Centro'),
  ('SV', '08', '0809', 'San Francisco Chinameca', 'La Paz Oeste'),
  ('SV', '08', '0810', 'San Juan Nonualco', 'La Paz Este'),
  ('SV', '08', '0811', 'San Juan Talpa', 'La Paz Oeste'),
  ('SV', '08', '0812', 'San Juan Tepezontes', 'La Paz Centro'),
  ('SV', '08', '0813', 'San Luis Talpa', 'La Paz Oeste'),
  ('SV', '08', '0814', 'San Miguel Tepezontes', 'La Paz Centro'),
  ('SV', '08', '0815', 'San Pedro Masahuat', 'La Paz Oeste'),
  ('SV', '08', '0816', 'San Pedro Nonualco', 'La Paz Centro'),
  ('SV', '08', '0817', 'San Rafael Obrajuelo', 'La Paz Este'),
  ('SV', '08', '0818', 'Santa María Ostuma', 'La Paz Centro'),
  ('SV', '08', '0819', 'Santiago Nonualco', 'La Paz Centro'),
  ('SV', '08', '0820', 'Tapalhuaca', 'La Paz Oeste'),
  ('SV', '08', '0821', 'Zacatecoluca', 'La Paz Este'),
  ('SV', '08', '0822', 'San Luis La Herradura', 'La Paz Centro'),
  ('SV', '09', '0901', 'Cinquera', 'Cabañas Oeste'),
  ('SV', '09', '0902', 'Guacotecti', 'Cabañas Este'),
  ('SV', '09', '0903', 'Ilobasco', 'Cabañas Oeste'),
  ('SV', '09', '0904', 'Jutiapa', 'Cabañas Oeste'),
  ('SV', '09', '0905', 'San Isidro', 'Cabañas Este'),
  ('SV', '09', '0906', 'Sensuntepeque', 'Cabañas Este'),
  ('SV', '09', '0907', 'Tejutepeque', 'Cabañas Oeste'),
  ('SV', '09', '0908', 'Victoria', 'Cabañas Este'),
  ('SV', '09', '0909', 'Dolores', 'Cabañas Este'),
  ('SV', '10', '1001', 'Apastepeque', 'San Vicente Norte'),
  ('SV', '10', '1002', 'Guadalupe', 'San Vicente Sur'),
  ('SV', '10', '1003', 'San Cayetano Istepeque', 'San Vicente Sur'),
  ('SV', '10', '1004', 'Santa Clara', 'San Vicente Norte'),
  ('SV', '10', '1005', 'Santo Domingo', 'San Vicente Norte'),
  ('SV', '10', '1006', 'San Esteban Catarina', 'San Vicente Norte'),
  ('SV', '10', '1007', 'San Ildefonso', 'San Vicente Norte'),
  ('SV', '10', '1008', 'San Lorenzo', 'San Vicente Norte'),
  ('SV', '10', '1009', 'San Sebastián', 'San Vicente Norte'),
  ('SV', '10', '1010', 'San Vicente', 'San Vicente Sur'),
  ('SV', '10', '1011', 'Tecoluca', 'San Vicente Sur'),
  ('SV', '10', '1012', 'Tepetitán', 'San Vicente Sur'),
  ('SV', '10', '1013', 'Verapaz', 'San Vicente Sur'),
  ('SV', '11', '1101', 'Alegría', 'Usulután Norte'),
  ('SV', '11', '1102', 'Berlín', 'Usulután Norte'),
  ('SV', '11', '1103', 'California', 'Usulután Este'),
  ('SV', '11', '1104', 'Concepción Batres', 'Usulután Este'),
  ('SV', '11', '1105', 'El Triunfo', 'Usulután Norte'),
  ('SV', '11', '1106', 'Ereguayquín', 'Usulután Este'),
  ('SV', '11', '1107', 'Estanzuelas', 'Usulután Norte'),
  ('SV', '11', '1108', 'Jiquilisco', 'Usulután Oeste'),
  ('SV', '11', '1109', 'Jucuapa', 'Usulután Norte'),
  ('SV', '11', '1110', 'Jucuarán', 'Usulután Este'),
  ('SV', '11', '1111', 'Mercedes Umaña', 'Usulután Norte'),
  ('SV', '11', '1112', 'Nueva Granada', 'Usulután Norte'),
  ('SV', '11', '1113', 'Ozatlán', 'Usulután Este'),
  ('SV', '11', '1114', 'Puerto El Triunfo', 'Usulután Oeste'),
  ('SV', '11', '1115', 'San Agustín', 'Usulután Oeste'),
  ('SV', '11', '1116', 'San Buenaventura', 'Usulután Norte'),
  ('SV', '11', '1117', 'San Dionisio', 'Usulután Este'),
  ('SV', '11', '1118', 'Santa Elena', 'Usulután Este'),
  ('SV', '11', '1119', 'San Francisco Javier', 'Usulután Oeste'),
  ('SV', '11', '1120', 'Santa María', 'Usulután Este'),
  ('SV', '11', '1121', 'Santiago de María', 'Usulután Norte'),
  ('SV', '11', '1122', 'Tecapán', 'Usulután Este'),
  ('SV', '11', '1123', 'Usulután', 'Usulután Este'),
  ('SV', '12', '1201', 'Carolina', 'San Miguel Norte'),
  ('SV', '12', '1202', 'Ciudad Barrios', 'San Miguel Norte'),
  ('SV', '12', '1203', 'Comacarán', 'San Miguel Centro'),
  ('SV', '12', '1204', 'Chapeltique', 'San Miguel Norte'),
  ('SV', '12', '1205', 'Chinameca', 'San Miguel Oeste'),
  ('SV', '12', '1206', 'Chirilagua', 'San Miguel Centro'),
  ('SV', '12', '1207', 'El Tránsito', 'San Miguel Oeste'),
  ('SV', '12', '1208', 'Lolotique', 'San Miguel Oeste'),
  ('SV', '12', '1209', 'Moncagua', 'San Miguel Centro'),
  ('SV', '12', '1210', 'Nueva Guadalupe', 'San Miguel Oeste'),
  ('SV', '12', '1211', 'Nuevo Edén de San Juan', 'San Miguel Norte'),
  ('SV', '12', '1212', 'Quelepa', 'San Miguel Centro'),
  ('SV', '12', '1213', 'San Antonio del Mosco', 'San Miguel Norte'),
  ('SV', '12', '1214', 'San Gerardo', 'San Miguel Norte'),
  ('SV', '12', '1215', 'San Jorge', 'San Miguel Oeste'),
  ('SV', '12', '1216', 'San Luis de La Reina', 'San Miguel Norte'),
  ('SV', '12', '1217', 'San Miguel', 'San Miguel Centro'),
  ('SV', '12', '1218', 'San Rafael Oriente', 'San Miguel Oeste'),
  ('SV', '12', '1219', 'Sesori', 'San Miguel Norte'),
  ('SV', '12', '1220', 'Uluazapa', 'San Miguel Centro'),
  ('SV', '13', '1301', 'Arambala', 'Morazán Norte'),
  ('SV', '13', '1302', 'Cacaopera', 'Morazán Norte'),
  ('SV', '13', '1303', 'Corinto', 'Morazán Norte'),
  ('SV', '13', '1304', 'Chilanga', 'Morazán Sur'),
  ('SV', '13', '1305', 'Delicias de Concepción', 'Morazán Sur'),
  ('SV', '13', '1306', 'El Divisadero', 'Morazán Sur'),
  ('SV', '13', '1307', 'El Rosario', 'Morazán Norte'),
  ('SV', '13', '1308', 'Gualococti', 'Morazán Sur'),
  ('SV', '13', '1309', 'Guatajiagua', 'Morazán Sur'),
  ('SV', '13', '1310', 'Joateca', 'Morazán Norte'),
  ('SV', '13', '1311', 'Jocoaitique', 'Morazán Norte'),
  ('SV', '13', '1312', 'Jocoro', 'Morazán Sur'),
  ('SV', '13', '1313', 'Lolotiquillo', 'Morazán Sur'),
  ('SV', '13', '1314', 'Meanguera', 'Morazán Norte'),
  ('SV', '13', '1315', 'Osicala', 'Morazán Sur'),
  ('SV', '13', '1316', 'Perquín', 'Morazán Norte'),
  ('SV', '13', '1317', 'San Carlos', 'Morazán Sur'),
  ('SV', '13', '1318', 'San Fernando', 'Morazán Norte'),
  ('SV', '13', '1319', 'San Francisco Gotera', 'Morazán Sur'),
  ('SV', '13', '1320', 'San Isidro', 'Morazán Norte'),
  ('SV', '13', '1321', 'San Simón', 'Morazán Sur'),
  ('SV', '13', '1322', 'Sensembra', 'Morazán Sur'),
  ('SV', '13', '1323', 'Sociedad', 'Morazán Sur'),
  ('SV', '13', '1324', 'Torola', 'Morazán Norte'),
  ('SV', '13', '1325', 'Yamabal', 'Morazán Sur'),
  ('SV', '13', '1326', 'Yoloaiquín', 'Morazán Sur'),
  ('SV', '14', '1401', 'Anamorós', 'La Unión Norte'),
  ('SV', '14', '1402', 'Bolívar', 'La Unión Norte'),
  ('SV', '14', '1403', 'Concepción de Oriente', 'La Unión Norte'),
  ('SV', '14', '1404', 'Conchagua', 'La Unión Sur'),
  ('SV', '14', '1405', 'El Carmen', 'La Unión Sur'),
  ('SV', '14', '1406', 'El Sauce', 'La Unión Norte'),
  ('SV', '14', '1407', 'Intipucá', 'La Unión Sur'),
  ('SV', '14', '1408', 'La Unión', 'La Unión Sur'),
  ('SV', '14', '1409', 'Lislique', 'La Unión Norte'),
  ('SV', '14', '1410', 'Meanguera del Golfo', 'La Unión Sur'),
  ('SV', '14', '1411', 'Nueva Esparta', 'La Unión Norte'),
  ('SV', '14', '1412', 'Pasaquina', 'La Unión Norte'),
  ('SV', '14', '1413', 'Polorós', 'La Unión Norte'),
  ('SV', '14', '1414', 'San Alejo', 'La Unión Sur'),
  ('SV', '14', '1415', 'San José La Fuente', 'La Unión Norte'),
  ('SV', '14', '1416', 'Santa Rosa de Lima', 'La Unión Norte'),
  ('SV', '14', '1417', 'Yayantique', 'La Unión Sur'),
  ('SV', '14', '1418', 'Yucuaiquín', 'La Unión Sur'),
  ('NI', '05', '0505', 'Jalapa', null),
  ('NI', '05', '0510', 'Murra', null),
  ('NI', '05', '0515', 'El Jícaro', null),
  ('NI', '05', '0520', 'San Fernando', null),
  ('NI', '05', '0525', 'Mozonte', null),
  ('NI', '05', '0530', 'Dipilto', null),
  ('NI', '05', '0535', 'Macuelizo', null),
  ('NI', '05', '0540', 'Santa María', null),
  ('NI', '05', '0545', 'Ocotal', null),
  ('NI', '05', '0550', 'Ciudad Antigua', null),
  ('NI', '05', '0555', 'Quilalí', null),
  ('NI', '05', '0560', 'Wiwilí de Nueva Segovia', null),
  ('NI', '10', '1005', 'Wiwilí de Jinotega', null),
  ('NI', '10', '1010', 'El Cuá', null),
  ('NI', '10', '1012', 'San José de Bocay', null),
  ('NI', '10', '1015', 'Santa María de Pantasma', null),
  ('NI', '10', '1020', 'San Rafael del Norte', null),
  ('NI', '10', '1025', 'San Sebastián de Yalí', null),
  ('NI', '10', '1030', 'La Concordia', null),
  ('NI', '10', '1035', 'Jinotega', null),
  ('NI', '20', '2005', 'Somoto', null),
  ('NI', '20', '2010', 'Totogalpa', null),
  ('NI', '20', '2015', 'Telpaneca', null),
  ('NI', '20', '2020', 'San Juan de Río Coco', null),
  ('NI', '20', '2025', 'Palacagüina', null),
  ('NI', '20', '2030', 'Yalagüina', null),
  ('NI', '20', '2035', 'San Lucas', null),
  ('NI', '20', '2040', 'Las Sabanas', null),
  ('NI', '20', '2045', 'San José de Cusmapa', null),
  ('NI', '25', '2505', 'Pueblo Nuevo', null),
  ('NI', '25', '2510', 'Condega', null),
  ('NI', '25', '2515', 'Estelí', null),
  ('NI', '25', '2520', 'San Juan de Limay', null),
  ('NI', '25', '2525', 'La Trinidad', null),
  ('NI', '25', '2530', 'San Nicolás', null),
  ('NI', '30', '3005', 'San Pedro del Norte', null),
  ('NI', '30', '3010', 'San Francisco del Norte', null),
  ('NI', '30', '3015', 'Cinco Pinos', null),
  ('NI', '30', '3020', 'Santo Tomás del Norte', null),
  ('NI', '30', '3025', 'El Viejo', null),
  ('NI', '30', '3030', 'Puerto Morazán', null),
  ('NI', '30', '3035', 'Somotillo', null),
  ('NI', '30', '3040', 'Villanueva', null),
  ('NI', '30', '3045', 'Chinandega', null),
  ('NI', '30', '3050', 'El Realejo', null),
  ('NI', '30', '3055', 'Corinto', null),
  ('NI', '30', '3060', 'Chichigalpa', null),
  ('NI', '30', '3065', 'Posoltega', null),
  ('NI', '35', '3505', 'Achuapa', null),
  ('NI', '35', '3510', 'El Sauce', null),
  ('NI', '35', '3515', 'Santa Rosa del Peñón', null),
  ('NI', '35', '3520', 'El Jicaral', null),
  ('NI', '35', '3525', 'Larreynaga', null),
  ('NI', '35', '3530', 'Telica', null),
  ('NI', '35', '3535', 'Quezalguaque', null),
  ('NI', '35', '3540', 'León', null),
  ('NI', '35', '3545', 'La Paz Centro', null),
  ('NI', '35', '3550', 'Nagarote', null),
  ('NI', '40', '4005', 'Rancho Grande', null),
  ('NI', '40', '4010', 'Río Blanco', null),
  ('NI', '40', '4015', 'El Tuma - La Dalia', null),
  ('NI', '40', '4020', 'San Isidro', null),
  ('NI', '40', '4025', 'Sébaco', null),
  ('NI', '40', '4030', 'Matagalpa', null),
  ('NI', '40', '4035', 'San Ramón', null),
  ('NI', '40', '4040', 'Matiguás', null),
  ('NI', '40', '4045', 'Muy Muy', null),
  ('NI', '40', '4050', 'Esquipulas', null),
  ('NI', '40', '4055', 'San Dionisio', null),
  ('NI', '40', '4060', 'Terrabona', null),
  ('NI', '40', '4065', 'Ciudad Darío', null),
  ('NI', '50', '5005', 'San José de los Remates', null),
  ('NI', '50', '5010', 'Boaco', null),
  ('NI', '50', '5015', 'Camoapa', null),
  ('NI', '50', '5020', 'Santa Lucía', null),
  ('NI', '50', '5025', 'Teustepe', null),
  ('NI', '50', '5030', 'San Lorenzo', null),
  ('NI', '55', '5505', 'San Francisco Libre', null),
  ('NI', '55', '5510', 'Tipitapa', null),
  ('NI', '55', '5515', 'Mateare', null),
  ('NI', '55', '5520', 'Villa El Carmen', null),
  ('NI', '55', '5522', 'Ciudad Sandino', null),
  ('NI', '55', '5525', 'Managua', null),
  ('NI', '55', '5530', 'Ticuantepe', null),
  ('NI', '55', '5532', 'El Crucero', null),
  ('NI', '55', '5535', 'San Rafael del Sur', null),
  ('NI', '60', '6005', 'Nindirí', null),
  ('NI', '60', '6010', 'Masaya', null),
  ('NI', '60', '6015', 'Tisma', null),
  ('NI', '60', '6020', 'La Concepción', null),
  ('NI', '60', '6025', 'Masatepe', null),
  ('NI', '60', '6030', 'Nandasmo', null),
  ('NI', '60', '6035', 'Catarina', null),
  ('NI', '60', '6040', 'San Juan de Oriente', null),
  ('NI', '60', '6045', 'Niquinohomo', null),
  ('NI', '65', '6505', 'Comalapa', null),
  ('NI', '65', '6507', 'San Francisco de Cuapa', null),
  ('NI', '65', '6510', 'Juigalpa', null),
  ('NI', '65', '6515', 'La Libertad', null),
  ('NI', '65', '6520', 'Santo Domingo', null),
  ('NI', '65', '6525', 'Santo Tomás', null),
  ('NI', '65', '6530', 'San Pedro de Lóvago', null),
  ('NI', '65', '6535', 'Acoyapa', null),
  ('NI', '65', '6540', 'Villa Sandino', null),
  ('NI', '65', '6545', 'El Coral', null),
  ('NI', '70', '7005', 'Diriá', null),
  ('NI', '70', '7010', 'Diriomo', null),
  ('NI', '70', '7015', 'Granada', null),
  ('NI', '70', '7020', 'Nandaime', null),
  ('NI', '75', '7505', 'San Marcos', null),
  ('NI', '75', '7510', 'Jinotepe', null),
  ('NI', '75', '7515', 'Dolores', null),
  ('NI', '75', '7520', 'Diriamba', null),
  ('NI', '75', '7525', 'El Rosario', null),
  ('NI', '75', '7530', 'La Paz de Carazo', null),
  ('NI', '75', '7535', 'Santa Teresa', null),
  ('NI', '75', '7540', 'La Conquista', null),
  ('NI', '80', '8005', 'Tola', null),
  ('NI', '80', '8010', 'Belén', null),
  ('NI', '80', '8015', 'Potosí', null),
  ('NI', '80', '8020', 'Buenos Aires', null),
  ('NI', '80', '8025', 'Moyogalpa', null),
  ('NI', '80', '8030', 'Altagracia', null),
  ('NI', '80', '8035', 'San Jorge', null),
  ('NI', '80', '8040', 'Rivas', null),
  ('NI', '80', '8045', 'San Juan del Sur', null),
  ('NI', '80', '8050', 'Cárdenas', null),
  ('NI', '85', '8505', 'Morrito', null),
  ('NI', '85', '8510', 'El Almendro', null),
  ('NI', '85', '8515', 'San Miguelito', null),
  ('NI', '85', '8520', 'San Carlos', null),
  ('NI', '85', '8525', 'El Castillo', null),
  ('NI', '85', '8530', 'San Juan de Nicaragua', null),
  ('NI', '91', '9105', 'Waspán', null),
  ('NI', '91', '9110', 'Puerto Cabezas', null),
  ('NI', '91', '9115', 'Rosita', null),
  ('NI', '91', '9120', 'Bonanza', null),
  ('NI', '91', '9125', 'Waslala', null),
  ('NI', '91', '9127', 'Mulukuku', null),
  ('NI', '91', '9130', 'Siuna', null),
  ('NI', '91', '9135', 'Prinzapolka', null),
  ('NI', '93', '9305', 'Paiwas', null),
  ('NI', '93', '9310', 'La Cruz de Río Grande', null),
  ('NI', '93', '9312', 'Desembocadura de Río Grande', null),
  ('NI', '93', '9315', 'Pearl Lagoon', null),
  ('NI', '93', '9316', 'El Tortuguero', null),
  ('NI', '93', '9320', 'El Rama', null),
  ('NI', '93', '9323', 'El Ayote', null),
  ('NI', '93', '9325', 'Muelle de los Bueyes', null),
  ('NI', '93', '9330', 'Kukra Hill', null),
  ('NI', '93', '9335', 'Corn Islands', null),
  ('NI', '93', '9340', 'Bluefields', null),
  ('NI', '93', '9345', 'Nueva Guinea', null),
  ('CR', '1', '101', 'San José', null),
  ('CR', '1', '102', 'Escazú', null),
  ('CR', '1', '103', 'Desamparados', null),
  ('CR', '1', '104', 'Puriscal', null),
  ('CR', '1', '105', 'Tarrazú', null),
  ('CR', '1', '106', 'Aserrí', null),
  ('CR', '1', '107', 'Mora', null),
  ('CR', '1', '108', 'Goicoechea', null),
  ('CR', '1', '109', 'Santa Ana', null),
  ('CR', '1', '110', 'Alajuelita', null),
  ('CR', '1', '111', 'Vázquez de Coronado', null),
  ('CR', '1', '112', 'Acosta', null),
  ('CR', '1', '113', 'Tibás', null),
  ('CR', '1', '114', 'Moravia', null),
  ('CR', '1', '115', 'Montes de Oca', null),
  ('CR', '1', '116', 'Turrubares', null),
  ('CR', '1', '117', 'Dota', null),
  ('CR', '1', '118', 'Curridabat', null),
  ('CR', '1', '119', 'Pérez Zeledón', null),
  ('CR', '1', '120', 'León Cortés Castro', null),
  ('CR', '2', '201', 'Alajuela', null),
  ('CR', '2', '202', 'San Ramón', null),
  ('CR', '2', '203', 'Grecia', null),
  ('CR', '2', '204', 'San Mateo', null),
  ('CR', '2', '205', 'Atenas', null),
  ('CR', '2', '206', 'Naranjo', null),
  ('CR', '2', '207', 'Palmares', null),
  ('CR', '2', '208', 'Poás', null),
  ('CR', '2', '209', 'Orotina', null),
  ('CR', '2', '210', 'San Carlos', null),
  ('CR', '2', '211', 'Zarcero', null),
  ('CR', '2', '212', 'Sarchí', null),
  ('CR', '2', '213', 'Upala', null),
  ('CR', '2', '214', 'Los Chiles', null),
  ('CR', '2', '215', 'Guatuso', null),
  ('CR', '2', '216', 'Río Cuarto', null),
  ('CR', '3', '301', 'Cartago', null),
  ('CR', '3', '302', 'Paraíso', null),
  ('CR', '3', '303', 'La Unión', null),
  ('CR', '3', '304', 'Jiménez', null),
  ('CR', '3', '305', 'Turrialba', null),
  ('CR', '3', '306', 'Alvarado', null),
  ('CR', '3', '307', 'Oreamuno', null),
  ('CR', '3', '308', 'El Guarco', null),
  ('CR', '4', '401', 'Heredia', null),
  ('CR', '4', '402', 'Barva', null),
  ('CR', '4', '403', 'Santo Domingo', null),
  ('CR', '4', '404', 'Santa Bárbara', null),
  ('CR', '4', '405', 'San Rafael', null),
  ('CR', '4', '406', 'San Isidro', null),
  ('CR', '4', '407', 'Belén', null),
  ('CR', '4', '408', 'Flores', null),
  ('CR', '4', '409', 'San Pablo', null),
  ('CR', '4', '410', 'Sarapiquí', null),
  ('CR', '5', '501', 'Liberia', null),
  ('CR', '5', '502', 'Nicoya', null),
  ('CR', '5', '503', 'Santa Cruz', null),
  ('CR', '5', '504', 'Bagaces', null),
  ('CR', '5', '505', 'Carrillo', null),
  ('CR', '5', '506', 'Cañas', null),
  ('CR', '5', '507', 'Abangares', null),
  ('CR', '5', '508', 'Tilarán', null),
  ('CR', '5', '509', 'Nandayure', null),
  ('CR', '5', '510', 'La Cruz', null),
  ('CR', '5', '511', 'Hojancha', null),
  ('CR', '6', '601', 'Puntarenas', null),
  ('CR', '6', '602', 'Esparza', null),
  ('CR', '6', '603', 'Buenos Aires', null),
  ('CR', '6', '604', 'Montes de Oro', null),
  ('CR', '6', '605', 'Osa', null),
  ('CR', '6', '606', 'Quepos', null),
  ('CR', '6', '607', 'Golfito', null),
  ('CR', '6', '608', 'Coto Brus', null),
  ('CR', '6', '609', 'Parrita', null),
  ('CR', '6', '610', 'Corredores', null),
  ('CR', '6', '611', 'Garabito', null),
  ('CR', '6', '612', 'Monteverde', null),
  ('CR', '6', '613', 'Puerto Jiménez', null),
  ('CR', '7', '701', 'Limón', null),
  ('CR', '7', '702', 'Pococí', null),
  ('CR', '7', '703', 'Siquirres', null),
  ('CR', '7', '704', 'Talamanca', null),
  ('CR', '7', '705', 'Matina', null),
  ('CR', '7', '706', 'Guácimo', null)
;

-- a) Los que ya estaban con el mismo nombre (sin importar tildes ni mayúsculas): quedan oficiales
update public.municipios m
   set codigo = x.pais || '-' || x.codigo, nombre = x.nombre, grupo = x.grupo, oficial = true
  from _munis x
  join public.departamentos d on d.pais = x.pais and d.codigo = x.depto
 where m.departamento_id = d.id
   and public.texto_busqueda(btrim(m.nombre)) = public.texto_busqueda(x.nombre)
   and m.codigo is null
   and not exists (select 1 from public.municipios o where o.codigo = x.pais || '-' || x.codigo);

-- b) Los que faltan
insert into public.municipios (departamento_id, nombre, codigo, grupo, oficial)
select d.id, x.nombre, x.pais || '-' || x.codigo, x.grupo, true
  from _munis x
  join public.departamentos d on d.pais = x.pais and d.codigo = x.depto
 where not exists (select 1 from public.municipios m where m.codigo = x.pais || '-' || x.codigo)
   and not exists (select 1 from public.municipios m
                    where m.departamento_id = d.id
                      and public.texto_busqueda(btrim(m.nombre)) = public.texto_busqueda(x.nombre));

-- c) Si cambió algo en la lista oficial (nombre o grupo), se corrige
update public.municipios m set nombre = x.nombre, grupo = x.grupo, oficial = true
  from _munis x
 where m.codigo = x.pais || '-' || x.codigo
   and (m.nombre <> x.nombre or m.grupo is distinct from x.grupo or not m.oficial);

-- d) Municipios mal escritos que se agregaron a mano ("Goascoran", "guascoran"): se unen al oficial
--    más parecido del mismo departamento y se pasan sus registros. Solo si el parecido es alto.
create or replace function public.unir_municipio(p_de bigint, p_a bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_de = p_a then return; end if;
  update public.clientes set municipio_id = p_a where municipio_id = p_de;
  update public.tiendas set municipio_id = p_a where municipio_id = p_de;
  update public.mototaxistas set municipio_id = p_a where municipio_id = p_de;
  update public.mototaxistas
     set municipios_extra = (select coalesce(array_agg(distinct v), '{}') from unnest(array_replace(municipios_extra, p_de, p_a)) v where v <> municipio_id)
   where p_de = any (municipios_extra);
  update public.publicidad set municipio_id = p_a where municipio_id = p_de;
  update public.compradores set municipio_id = p_a where municipio_id = p_de;
  -- Las aldeas se pasan al otro municipio (las repetidas se juntan)
  update public.aldeas a set municipio_id = p_a
   where a.municipio_id = p_de
     and not exists (select 1 from public.aldeas b where b.municipio_id = p_a and b.clave = a.clave);
  update public.aldeas b set usos = b.usos + a.usos
    from public.aldeas a where a.municipio_id = p_de and b.municipio_id = p_a and b.clave = a.clave;
  delete from public.aldeas where municipio_id = p_de;
  delete from public.municipios where id = p_de;
end $$;
revoke execute on function public.unir_municipio(bigint, bigint) from public, anon, authenticated;

-- ===========================================================================
-- 4) Aldeas: se guardan solas por municipio y se sugieren a los siguientes
-- ===========================================================================
create table if not exists public.aldeas (
  id bigint generated always as identity primary key,
  municipio_id bigint not null references public.municipios (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  -- Para comparar sin tildes ni mayúsculas ("Concepción" = "concepcion")
  clave text generated always as (public.texto_busqueda(regexp_replace(btrim(nombre), '\s+', ' ', 'g'))) stored,
  -- lista: vino precargada; usuario: la escribió alguien al registrarse; admin: la agregaste tú
  origen text not null default 'usuario' check (origen in ('lista', 'usuario', 'admin')),
  revisada boolean not null default false,
  usos int not null default 0,
  creado_en timestamptz not null default now()
);
create unique index if not exists aldeas_municipio_clave_key on public.aldeas (municipio_id, clave);
create index if not exists aldeas_nuevas_idx on public.aldeas (creado_en desc) where origen = 'usuario' and not revisada;

alter table public.aldeas enable row level security;
drop policy if exists "aldeas publicas" on public.aldeas;
create policy "aldeas publicas" on public.aldeas for select to anon, authenticated using (true);
drop policy if exists "admin panel aldeas" on public.aldeas;
create policy "admin panel aldeas" on public.aldeas
  for all to authenticated using ((select public.es_admin_panel())) with check ((select public.es_admin_panel()));
grant select on public.aldeas to anon, authenticated;
grant insert, update, delete on public.aldeas to authenticated;

-- Ahora sí: unir los municipios mal escritos con el oficial más parecido (paso 3d)
do $$
declare r record;
begin
  for r in
    select distinct on (m.id) m.id as de, o.id as a, m.nombre as mal, o.nombre as bien
      from public.municipios m
      join public.municipios o on o.departamento_id = m.departamento_id and o.oficial and o.id <> m.id
     where not m.oficial
       and (extensions.similarity(public.texto_busqueda(m.nombre), public.texto_busqueda(o.nombre)) >= 0.5
            or (char_length(o.nombre) >= 5
                and extensions.levenshtein(public.texto_busqueda(btrim(m.nombre)), public.texto_busqueda(o.nombre)) <= 2))
     order by m.id,
              extensions.levenshtein(public.texto_busqueda(btrim(m.nombre)), public.texto_busqueda(o.nombre)),
              extensions.similarity(public.texto_busqueda(m.nombre), public.texto_busqueda(o.nombre)) desc
  loop
    raise notice 'Municipio "%" se unió a "%"', r.mal, r.bien;
    perform public.unir_municipio(r.de, r.a);
  end loop;
end $$;

-- Nombre bonito para lo que se escribe todo en minúsculas o todo en mayúsculas:
-- "concepcion de maria" -> "Concepcion de Maria"
create or replace function public.nombre_propio(t text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v text := regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g');
  w text;
  r text := '';
  n int := 0;
begin
  if v = '' or (v <> lower(v) and v <> upper(v)) then return v; end if;
  foreach w in array string_to_array(lower(v), ' ') loop
    n := n + 1;
    if n > 1 and w in ('de', 'del', 'la', 'las', 'los', 'el', 'y', 'e') then
      r := r || ' ' || w;
    else
      r := r || case when n > 1 then ' ' else '' end || upper(left(w, 1)) || substr(w, 2);
    end if;
  end loop;
  return r;
end $$;

-- Guarda la aldea (si no estaba) y devuelve su nombre como está en la lista.
-- p_contar: suma 1 a "usos" (cuántas personas la eligieron).
create or replace function public.registrar_aldea(p_municipio bigint, p_nombre text, p_contar boolean default true)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v text := public.nombre_propio(left(coalesce(p_nombre, ''), 80));
  r text;
begin
  if v = '' or p_municipio is null then return v; end if;
  select a.nombre into r from public.aldeas a
   where a.municipio_id = p_municipio and a.clave = public.texto_busqueda(v);
  if found then
    if p_contar then
      update public.aldeas set usos = usos + 1 where municipio_id = p_municipio and clave = public.texto_busqueda(v);
    end if;
    return r;
  end if;
  insert into public.aldeas (municipio_id, nombre, origen, usos)
  values (p_municipio, v, 'usuario', case when p_contar then 1 else 0 end)
  on conflict (municipio_id, clave) do nothing;
  return v;
end $$;
revoke execute on function public.registrar_aldea(bigint, text, boolean) from public, anon, authenticated;

-- Aldeas parecidas a lo que se escribe (sin importar tildes, mayúsculas ni errores pequeños)
create or replace function public.buscar_aldeas(p_municipio bigint, p_texto text, p_limite int default 6)
returns table (id bigint, nombre text, parecido real)
language sql stable security definer set search_path = '' as $$
  select a.id, a.nombre,
         greatest(extensions.similarity(a.clave, public.texto_busqueda(p_texto)),
                  case when a.clave like public.texto_busqueda(btrim(p_texto)) || '%' then 0.9 else 0 end)::real as parecido
    from public.aldeas a
   where a.municipio_id = p_municipio
     and btrim(coalesce(p_texto, '')) <> ''
   order by parecido desc, a.usos desc, a.nombre
   limit least(greatest(coalesce(p_limite, 6), 1), 20)
$$;
grant execute on function public.buscar_aldeas(bigint, text, int) to anon, authenticated;

-- ===========================================================================
-- 5) Clientes, tiendas y compradores escritos igual que la lista
-- ===========================================================================
-- Al guardar: país, departamento y municipio salen de la lista, y la aldea se registra con su nombre
create or replace function public.normalizar_ubicacion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_pais text; v_dep text; v_mun text;
  v_contar boolean;
begin
  if new.municipio_id is null then return new; end if;
  select p.nombre, d.nombre, m.nombre into v_pais, v_dep, v_mun
    from public.municipios m
    join public.departamentos d on d.id = m.departamento_id
    join public.paises p on p.codigo = d.pais
   where m.id = new.municipio_id;
  if not found then return new; end if;
  new.pais := v_pais;
  new.region := v_dep;
  new.ciudad := v_mun;
  if btrim(coalesce(new.aldea, '')) <> '' then
    v_contar := coalesce(current_setting('tnl.sin_contar', true), '') <> '1'
                and (tg_op = 'INSERT' or old.aldea is distinct from new.aldea or old.municipio_id is distinct from new.municipio_id);
    new.aldea := public.registrar_aldea(new.municipio_id, new.aldea, v_contar);
  end if;
  return new;
end $$;

drop trigger if exists clientes_ubicacion on public.clientes;
create trigger clientes_ubicacion before insert or update of municipio_id, aldea on public.clientes
  for each row execute function public.normalizar_ubicacion();
drop trigger if exists tiendas_ubicacion on public.tiendas;
create trigger tiendas_ubicacion before insert or update of municipio_id, aldea on public.tiendas
  for each row execute function public.normalizar_ubicacion();
drop trigger if exists compradores_ubicacion on public.compradores;
create trigger compradores_ubicacion before insert or update of municipio_id, aldea on public.compradores
  for each row execute function public.normalizar_ubicacion();

-- Los que se registraron escribiendo el municipio (sin elegirlo de la lista): se busca en la lista
create or replace function public.municipio_parecido(p_pais text, p_region text, p_ciudad text)
returns bigint language sql stable security definer set search_path = '' as $$
  select m.id
    from public.municipios m
    join public.departamentos d on d.id = m.departamento_id
    join public.paises p on p.codigo = d.pais
   where public.texto_busqueda(p.nombre) = public.texto_busqueda(btrim(coalesce(p_pais, '')))
     and (btrim(coalesce(p_region, '')) = ''
          or public.texto_busqueda(d.nombre) = public.texto_busqueda(btrim(p_region))
          or extensions.similarity(public.texto_busqueda(d.nombre), public.texto_busqueda(p_region)) >= 0.5)
     and btrim(coalesce(p_ciudad, '')) <> ''
     and (public.texto_busqueda(m.nombre) = public.texto_busqueda(btrim(p_ciudad))
          or extensions.similarity(public.texto_busqueda(m.nombre), public.texto_busqueda(p_ciudad)) >= 0.5
          or (char_length(m.nombre) >= 5
              and extensions.levenshtein(public.texto_busqueda(m.nombre), public.texto_busqueda(btrim(p_ciudad))) <= 2))
   order by (public.texto_busqueda(m.nombre) = public.texto_busqueda(btrim(p_ciudad))) desc,
            (public.texto_busqueda(d.nombre) = public.texto_busqueda(btrim(coalesce(p_region, '')))) desc,
            extensions.similarity(public.texto_busqueda(m.nombre), public.texto_busqueda(p_ciudad)) desc,
            m.oficial desc
   limit 1
$$;
revoke execute on function public.municipio_parecido(text, text, text) from public, anon, authenticated;

update public.clientes c set municipio_id = public.municipio_parecido(c.pais, c.region, c.ciudad)
 where c.municipio_id is null and c.ciudad <> '' and public.municipio_parecido(c.pais, c.region, c.ciudad) is not null;
update public.tiendas t set municipio_id = public.municipio_parecido(t.pais, t.region, t.ciudad)
 where t.municipio_id is null and t.ciudad <> '' and public.municipio_parecido(t.pais, t.region, t.ciudad) is not null;
update public.compradores c set municipio_id = public.municipio_parecido(c.pais, c.region, c.ciudad)
 where c.municipio_id is null and c.ciudad <> '' and public.municipio_parecido(c.pais, c.region, c.ciudad) is not null;

-- Nombres de país, departamento y municipio como en la lista (solo donde cambian)
update public.clientes c set pais = p.nombre, region = d.nombre, ciudad = m.nombre
  from public.municipios m join public.departamentos d on d.id = m.departamento_id join public.paises p on p.codigo = d.pais
 where m.id = c.municipio_id and (c.pais, c.region, c.ciudad) is distinct from (p.nombre, d.nombre, m.nombre);
update public.tiendas t set pais = p.nombre, region = d.nombre, ciudad = m.nombre
  from public.municipios m join public.departamentos d on d.id = m.departamento_id join public.paises p on p.codigo = d.pais
 where m.id = t.municipio_id and (t.pais, t.region, t.ciudad) is distinct from (p.nombre, d.nombre, m.nombre);
update public.compradores c set pais = p.nombre, region = d.nombre, ciudad = m.nombre
  from public.municipios m join public.departamentos d on d.id = m.departamento_id join public.paises p on p.codigo = d.pais
 where m.id = c.municipio_id and (c.pais, c.region, c.ciudad) is distinct from (p.nombre, d.nombre, m.nombre);

-- Aldeas que ya están escritas en clientes, tiendas y compradores: se guardan en la lista
-- y se dejan escritas igual que en la lista
insert into public.aldeas (municipio_id, nombre, origen, usos)
select x.municipio_id, min(x.nombre), 'usuario', count(*)
  from (select municipio_id, public.nombre_propio(aldea) as nombre from public.clientes where municipio_id is not null and btrim(aldea) <> ''
        union all
        select municipio_id, public.nombre_propio(aldea) from public.tiendas where municipio_id is not null and btrim(aldea) <> ''
        union all
        select municipio_id, public.nombre_propio(aldea) from public.compradores where municipio_id is not null and btrim(aldea) <> '') x
 group by x.municipio_id, public.texto_busqueda(x.nombre)
on conflict (municipio_id, clave) do nothing;
update public.clientes c set aldea = a.nombre from public.aldeas a
 where a.municipio_id = c.municipio_id and a.clave = public.texto_busqueda(regexp_replace(btrim(c.aldea), '\s+', ' ', 'g')) and c.aldea <> a.nombre;
update public.tiendas t set aldea = a.nombre from public.aldeas a
 where a.municipio_id = t.municipio_id and a.clave = public.texto_busqueda(regexp_replace(btrim(t.aldea), '\s+', ' ', 'g')) and t.aldea <> a.nombre;
update public.compradores c set aldea = a.nombre from public.aldeas a
 where a.municipio_id = c.municipio_id and a.clave = public.texto_busqueda(regexp_replace(btrim(c.aldea), '\s+', ' ', 'g')) and c.aldea <> a.nombre;

-- ===========================================================================
-- 6) Versión de la lista: la App la baja solo cuando cambia
-- ===========================================================================
create table if not exists public.ubicaciones_version (
  id int primary key default 1 check (id = 1),
  version bigint not null default 1,
  actualizado_en timestamptz not null default now()
);
insert into public.ubicaciones_version (id) values (1) on conflict (id) do nothing;
alter table public.ubicaciones_version enable row level security;
drop policy if exists "version publica" on public.ubicaciones_version;
create policy "version publica" on public.ubicaciones_version for select to anon, authenticated using (true);
grant select on public.ubicaciones_version to anon, authenticated;

create or replace function public.subir_version_ubicaciones() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.ubicaciones_version set version = version + 1, actualizado_en = now() where id = 1;
  return null;
end $$;

drop trigger if exists paises_version on public.paises;
create trigger paises_version after insert or delete or update on public.paises
  for each statement execute function public.subir_version_ubicaciones();
drop trigger if exists departamentos_version on public.departamentos;
create trigger departamentos_version after insert or delete or update of nombre, pais on public.departamentos
  for each statement execute function public.subir_version_ubicaciones();
drop trigger if exists municipios_version on public.municipios;
create trigger municipios_version after insert or delete or update of nombre, departamento_id, grupo on public.municipios
  for each statement execute function public.subir_version_ubicaciones();
drop trigger if exists aldeas_version on public.aldeas;
create trigger aldeas_version after insert or delete or update of nombre, municipio_id on public.aldeas
  for each statement execute function public.subir_version_ubicaciones();

-- Toda la lista para la App (y el sitio). Si la App ya tiene esta versión, solo responde la versión.
-- Claves cortas para que pese poco: i = id, n = nombre, p = país, d = departamento, m = municipio, g = grupo.
create or replace function public.app_ubicaciones(p_version bigint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v bigint;
begin
  select version into v from public.ubicaciones_version where id = 1;
  if p_version is not null and p_version = v then
    return jsonb_build_object('version', v, 'sin_cambios', true);
  end if;
  return jsonb_build_object(
    'version', v,
    'paises', coalesce((select jsonb_agg(jsonb_build_object('c', p.codigo, 'n', p.nombre, 't', p.codigo_tel,
                                   'r', p.etiqueta_region, 'm', p.etiqueta_ciudad) order by p.orden, p.nombre)
                          from public.paises p), '[]'::jsonb),
    'departamentos', coalesce((select jsonb_agg(jsonb_build_object('i', d.id, 'p', d.pais, 'n', d.nombre) order by d.pais, d.nombre)
                                 from public.departamentos d), '[]'::jsonb),
    'municipios', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('i', m.id, 'd', m.departamento_id, 'n', m.nombre, 'g', m.grupo))
                                             order by m.departamento_id, m.nombre)
                              from public.municipios m), '[]'::jsonb),
    'aldeas', coalesce((select jsonb_agg(jsonb_build_object('i', a.id, 'm', a.municipio_id, 'n', a.nombre) order by a.municipio_id, a.nombre)
                          from public.aldeas a), '[]'::jsonb)
  );
end $$;
revoke execute on function public.app_ubicaciones(bigint) from public;
grant execute on function public.app_ubicaciones(bigint) to anon, authenticated;

-- ===========================================================================
-- 7) Panel: unir aldeas repetidas o mal escritas
-- ===========================================================================
-- Pasa todo lo que dice "p_de" a "p_a" (clientes, tiendas, compradores) y borra "p_de"
create or replace function public.unir_aldea(p_de bigint, p_a bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  de public.aldeas;
  a public.aldeas;
begin
  if not (select public.es_admin_panel()) then raise exception 'Solo el administrador puede unir aldeas'; end if;
  perform set_config('tnl.sin_contar', '1', true);
  select * into de from public.aldeas where id = p_de;
  select * into a from public.aldeas where id = p_a;
  if de.id is null or a.id is null or de.id = a.id then return; end if;
  update public.clientes set aldea = a.nombre, municipio_id = a.municipio_id
   where municipio_id = de.municipio_id and public.texto_busqueda(btrim(aldea)) = de.clave;
  update public.tiendas set aldea = a.nombre, municipio_id = a.municipio_id
   where municipio_id = de.municipio_id and public.texto_busqueda(btrim(aldea)) = de.clave;
  update public.compradores set aldea = a.nombre, municipio_id = a.municipio_id
   where municipio_id = de.municipio_id and public.texto_busqueda(btrim(aldea)) = de.clave;
  update public.aldeas set usos = usos + de.usos, revisada = true where id = a.id;
  delete from public.aldeas where id = de.id;
end $$;
revoke execute on function public.unir_aldea(bigint, bigint) from public, anon;
grant execute on function public.unir_aldea(bigint, bigint) to authenticated;

-- Cambia el nombre de una aldea y lo corrige donde ya estaba escrito
create or replace function public.renombrar_aldea(p_id bigint, p_nombre text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a public.aldeas;
  v text := regexp_replace(btrim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  otra bigint;
begin
  if not (select public.es_admin_panel()) then raise exception 'Solo el administrador puede cambiar aldeas'; end if;
  if v = '' or char_length(v) > 80 then return 'Escribe un nombre de 1 a 80 letras.'; end if;
  select * into a from public.aldeas where id = p_id;
  if a.id is null then return 'Esa aldea ya no existe.'; end if;
  select id into otra from public.aldeas where municipio_id = a.municipio_id and clave = public.texto_busqueda(v) and id <> a.id;
  perform set_config('tnl.sin_contar', '1', true);
  if otra is not null then
    -- Ya hay otra con ese nombre: se unen y queda con el nombre nuevo
    perform public.unir_aldea(a.id, otra);
    a.clave := (select clave from public.aldeas where id = otra);
    a.municipio_id := (select municipio_id from public.aldeas where id = otra);
    update public.aldeas set nombre = v, revisada = true where id = otra;
  else
    update public.aldeas set nombre = v, revisada = true where id = a.id;
  end if;
  update public.clientes set aldea = v where municipio_id = a.municipio_id and public.texto_busqueda(btrim(aldea)) = a.clave and aldea <> v;
  update public.tiendas set aldea = v where municipio_id = a.municipio_id and public.texto_busqueda(btrim(aldea)) = a.clave and aldea <> v;
  update public.compradores set aldea = v where municipio_id = a.municipio_id and public.texto_busqueda(btrim(aldea)) = a.clave and aldea <> v;
  return null;
end $$;
revoke execute on function public.renombrar_aldea(bigint, text) from public, anon;
grant execute on function public.renombrar_aldea(bigint, text) to authenticated;

-- Parejas de aldeas que se parecen mucho en el mismo municipio (para revisarlas en el panel)
create or replace function public.aldeas_parecidas(p_municipio bigint default null, p_limite int default 200)
returns table (municipio_id bigint, id_a bigint, nombre_a text, usos_a int, origen_a text,
               id_b bigint, nombre_b text, usos_b int, origen_b text, parecido real)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.es_admin_panel()) then raise exception 'Solo el administrador'; end if;
  return query
  select a.municipio_id, a.id, a.nombre, a.usos, a.origen, b.id, b.nombre, b.usos, b.origen,
         extensions.similarity(a.clave, b.clave)::real
    from public.aldeas a
    join public.aldeas b on b.municipio_id = a.municipio_id and b.id > a.id
   where (p_municipio is null or a.municipio_id = p_municipio)
     and (a.origen = 'usuario' or b.origen = 'usuario' or p_municipio is not null)
     and (extensions.similarity(a.clave, b.clave) >= 0.6
          or (char_length(a.clave) >= 6 and extensions.levenshtein(a.clave, b.clave) <= 2))
   order by 10 desc
   limit least(greatest(coalesce(p_limite, 200), 1), 1000);
end $$;
revoke execute on function public.aldeas_parecidas(bigint, int) from public, anon;
grant execute on function public.aldeas_parecidas(bigint, int) to authenticated;

select set_config('tnl.sin_contar', '', false);

-- Que la API vea las tablas y funciones nuevas al momento
notify pgrst, 'reload schema';

-- Revisa: cuántos departamentos y municipios hay por país (debe dar HN 18/298, GT 22/340,
-- SV 14/262, NI 17/153, CR 7/84; más los municipios que agregaste a mano que no se pudieron unir)
select p.nombre as pais, count(distinct d.id) as departamentos, count(m.id) as municipios,
       count(m.id) filter (where not m.oficial) as agregados_a_mano
  from public.paises p
  left join public.departamentos d on d.pais = p.codigo
  left join public.municipios m on m.departamento_id = d.id
 group by p.nombre, p.orden order by p.orden;
