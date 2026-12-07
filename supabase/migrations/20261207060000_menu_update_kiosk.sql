-- 2026-12-07 다래락 키오스크 기준 메뉴판 갱신
-- 분식: 키오스크에 있는 10개만 남기고 11개 판매 중단 (행은 지우지 않음: 지난 먹음 기록·후기가 메뉴 이름을 잃지 않게, FK RESTRICT)
-- 새 메뉴: 일품 소고기국밥 5,000원, 양식 카레라이스 4,500원 (영양·시중가는 메뉴 이름 기준 추정)
update public.menus set on_sale = false
 where id in ('b3', 'b4', 'b5', 'b9', 'b10', 'b13', 'b14', 'b18', 'b19', 'b20', 'b21');

insert into public.menus (id, category, name, price, market_price, kcal, protein, carbs, sugar, tags, sort_order, on_sale) values
  ('i14', '일품', '소고기국밥', 5000, 9000, 650, 35, 80, 4, array['국물', '매콤', '고기']::text[], 14, true),
  ('y10', '양식', '카레라이스', 4500, 8000, 700, 18, 115, 10, array['밥']::text[], 24, true)
on conflict (id) do update set category = excluded.category, name = excluded.name, price = excluded.price,
  market_price = excluded.market_price, kcal = excluded.kcal, protein = excluded.protein, carbs = excluded.carbs,
  sugar = excluded.sugar, tags = excluded.tags, on_sale = true;

-- 화면 순서를 js/data.js 와 맞춤 (새 메뉴가 같은 분류 끝에 오도록)
update public.menus m set sort_order = v.ord from (values
  ('i1', 1),
  ('i2', 2),
  ('i3', 3),
  ('i4', 4),
  ('i5', 5),
  ('i6', 6),
  ('i7', 7),
  ('i8', 8),
  ('i9', 9),
  ('i10', 10),
  ('i11', 11),
  ('i12', 12),
  ('i13', 13),
  ('i14', 14),
  ('y1', 15),
  ('y2', 16),
  ('y3', 17),
  ('y4', 18),
  ('y5', 19),
  ('y6', 20),
  ('y7', 21),
  ('y8', 22),
  ('y9', 23),
  ('y10', 24),
  ('b1', 25),
  ('b2', 26),
  ('b3', 27),
  ('b4', 28),
  ('b5', 29),
  ('b6', 30),
  ('b7', 31),
  ('b8', 32),
  ('b9', 33),
  ('b10', 34),
  ('b11', 35),
  ('b12', 36),
  ('b13', 37),
  ('b14', 38),
  ('b15', 39),
  ('b16', 40),
  ('b17', 41),
  ('b18', 42),
  ('b19', 43),
  ('b20', 44),
  ('b21', 45)
) as v(id, ord) where m.id = v.id;
