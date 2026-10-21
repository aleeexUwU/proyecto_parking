-- Pruebas del esquema (ejecutar después de schema.sql).
-- Todo va dentro de una transacción que se deshace al final: no deja datos.
-- Si un ASSERT falla, el editor muestra el error y no sigue.
begin;

-- 1. calcular_precio: 120 min -> 120 x 0,04 x 1,10 = 5,28
do $$
declare j json := calcular_precio(1, '2026-11-01 10:00+01', '2026-11-01 12:00+01');
begin
  assert (j->>'minutos')::int = 120, 'minutos: ' || j;
  assert (j->>'importe_base')::numeric = 4.80, 'base: ' || j;
  assert (j->>'gastos_gestion')::numeric = 0.48, 'gastos: ' || j;
  assert (j->>'total')::numeric = 5.28, 'total: ' || j;
  raise notice 'OK calcular_precio %', j;
end $$;

-- 2. Entrada sin reserva abre; 3. segunda entrada misma matrícula se deniega
do $$
declare j json; libres_antes int := plazas_libres(1, now(), now() + interval '1 minute');
begin
  j := barrera_entrada(1, 'tst-0001 z', 'demo-esp32-1');
  assert (j->>'abrir')::boolean, 'entrada sin reserva: ' || j;
  assert j->>'tipo' = 'sin_reserva', 'tipo: ' || j;
  assert plazas_libres(1, now(), now() + interval '1 minute') = libres_antes - 1, 'no ocupa plaza';
  assert exists (select 1 from acceso where matricula_leida = 'TST0001Z' and resultado = 'permitido'), 'sin acceso';

  j := barrera_entrada(1, 'TST0001Z', 'demo-esp32-1');
  assert not (j->>'abrir')::boolean, 'segunda entrada debería denegarse: ' || j;
  assert exists (select 1 from acceso where matricula_leida = 'TST0001Z' and resultado = 'denegado'), 'sin acceso denegado';
  raise notice 'OK barrera_entrada';
end $$;

-- 4. Salida: cobra toda la estancia (simulamos 120 min dentro -> 5,28)
do $$
declare j json;
begin
  update reserva set entrada_real = now() - interval '120 minutes', entrada_prevista = now() - interval '120 minutes'
   where matricula = 'TST0001Z' and estado = 'en_curso';
  j := barrera_salida(1, 'TST-0001-Z', 'demo-esp32-1');
  assert (j->>'abrir')::boolean, 'salida: ' || j;
  assert (j->>'minutos')::int = 120, 'minutos salida: ' || j;
  assert (j->>'importe')::numeric = 5.28, 'importe salida: ' || j;
  assert exists (select 1 from reserva where matricula = 'TST0001Z' and estado = 'finalizada' and salida_real is not null), 'no finalizada';
  assert exists (select 1 from pago p join reserva r using (id_reserva)
                  where r.matricula = 'TST0001Z' and p.concepto = 'estancia' and p.importe = 5.28), 'sin pago';
  raise notice 'OK barrera_salida %', j;
end $$;

-- 5. Clave incorrecta -> error
do $$
begin
  begin
    perform barrera_entrada(1, 'TST0002Z', 'clave-mala');
    assert false, 'la clave incorrecta no dio error';
  exception when raise_exception then
    assert sqlerrm = 'Clave de dispositivo no válida', 'mensaje: ' || sqlerrm;
  end;
  begin
    perform barrera_entrada(2, 'TST0002Z', 'demo-esp32-1');   -- clave de otro parking
    assert false, 'la clave de otro parking no dio error';
  exception when raise_exception then null;
  end;
  raise notice 'OK clave incorrecta';
end $$;

rollback;
