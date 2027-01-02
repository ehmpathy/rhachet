# S103 — budget values carry their units; iso-quant ships standalone, iso-price extends it

## .said

oh wait why not a size and rate for cpu ?

yeah, isnt there a max stock of cpu usable at a time? just like ram ? or is cpu always only a rate; i guess i wondered about hz vs cores

ok cool. yeah rate seems more intuitive for unit in cores ; i dont understand ms per second, could you explain that to me

yeah, cores seems more intuitive. so show me the example. budget: { iron: { cpu: { rate: 'CORE 2' }, ram: { size: { 'MB 256' }, ? (can we use IsoPrice and IsoDuration for the budget values to get clear units in the values

should ehmpathy ship an iso-unit ?

but the unit concept of prefix + treatment of numbers separately is exactly how price works right? so iso-quant would be iso-price without the price specific details. (or, iso price would then use iso-quant)

so how about iso-units? whats the more iso standard for united quantities ? or is quant fine enough

quantity feels like a weird term for it though

hmmm. define metric vs quantity vs measure

lets go with iso-quant ; quant is an abbreviation of quantity, and is the IsoQuant<TUnit> generic we want to use

so lets capture this dream to promote iso quant as standalone, and swap iso-price to extend it

and capture that it should know all about unit conversions inside of it

just like iso price enables mix of units; - compound rates convert on both sides (GiB/min ↔ MiB/s), and counts like CORE are covered; ;;; importantly, multiplication and division still must work though, just like in physics; - compare, sum and subtract work across units of one family by converting; mixing families (MiB + CORE) is refused, with the error naming both;

and by 'just like iso price enables mixing of units' i actually meant 'just like iso price enables customization of units'

it doesnt need to declare CORE out of the box, only iso go into iso-quant out of the box. it just needs to be able to allow custom units to be declared

## .settled

- `iron` is a grid of resource × measure: `iron.cpu.rate`, `iron.ram.size`, `iron.disk.{size, rate}`;
  `cpu.size` and `ram.rate` have no kernel control and stay empty
- cpu's rate is in cores (`'CORE 2'`), never ms per second
- budget values carry their unit: `time.*` as `IsoDuration` (iso-time); `iron.*` as
  `IsoQuant<TUnit>` words (`'CORE 2'`, `'MiB 256'`, `'MiB/s 50'`)
- `iso-quant` (`quant` = quantity, the iso/iec 80000 term) ships standalone; iso-price swaps to
  extend it; every unit conversion lives inside iso-quant
- out of the box iso-quant ships only iso-standard units; a caller declares custom units and
  families, as iso-price allows custom currencies, and a custom unit behaves as a built-in one;
  `CORE` is rhachet's own declaration, never iso-quant's
- sum, sub, and compare need one family (refused across families, the error names both); multiply
  and divide work across families as in physics, and the result carries the derived unit
  (`MiB/s × s = MiB`, `CORE × s = cpu time`)
- until it ships, rhachet types budget values with a thin local `IsoQuant` of the same words shape

## .landed

| where | what |
|---|---|
| `.dream/v2026_12_10.reseed.iso-quant.md` | the package, its conversion scope, iso-price on top |
| `.radio/` | the task, as `ehmpathy/rhachet-briefs-ehmpathy#13` |
| `1.vision.domain.subdomain=budget.key.md` | the grid, the units, the walk |
| `.fulcrums/…F79…`, `…F80…`, `…F81…`, `…F82…` | the grid ruled; the three disk forks, open |
| `domain.terms/term=mech.budget.iron.{size,rate,core}` | the new terms |
