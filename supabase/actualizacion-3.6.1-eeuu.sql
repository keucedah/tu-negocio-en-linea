-- Tu Negocio en Línea HN — versión 3.6.1: Estados Unidos en la lista de países.
-- SOLO si ya ejecutaste actualizacion-3.6.sql antes de este cambio. (La versión nueva de
-- actualizacion-3.6.sql ya trae a Estados Unidos.) Se puede ejecutar más de una vez.
--
-- Estados Unidos: el estado se elige de la lista (50 estados, Washington D. C. y Puerto Rico)
-- y la ciudad se escribe a mano, porque son miles de ciudades.

insert into public.paises (codigo, nombre, codigo_tel, etiqueta_region, etiqueta_ciudad, orden) values
  ('US', 'Estados Unidos', '1', 'Estado', 'Ciudad', 6)
on conflict (codigo) do update set nombre = excluded.nombre, codigo_tel = excluded.codigo_tel,
  etiqueta_region = excluded.etiqueta_region, etiqueta_ciudad = excluded.etiqueta_ciudad, orden = excluded.orden;

insert into public.departamentos (pais, codigo, nombre)
select x.pais, x.codigo, x.nombre
  from (values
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
  ) as x (pais, codigo, nombre)
 where not exists (select 1 from public.departamentos d
                    where d.pais = x.pais and public.texto_busqueda(btrim(d.nombre)) = public.texto_busqueda(x.nombre));

notify pgrst, 'reload schema';

-- Verificación: debe decir Estados Unidos | 52
select p.nombre, count(d.id) as estados
  from public.paises p left join public.departamentos d on d.pais = p.codigo
 where p.codigo = 'US' group by p.nombre;
