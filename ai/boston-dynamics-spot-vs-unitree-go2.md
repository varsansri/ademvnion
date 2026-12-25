# Boston Dynamics Spot vs Unitree Go2

Canonical page: https://ademvnion.com/inside/boston-dynamics-spot-vs-unitree-go2/  
Updated: 2026-12-25  
Publisher: Adem (ademvnion.com)

## What it is

For home learning, pick Go2 Air at $1,600 (Unitree list price, 25 Dec 2026). For factory inspections, pick Spot and get a quote to know today’s price gap (IEEE Spectrum reported $74,500 for the Explorer kit in 2020).

## Facts

- Learning at home · Go2 Air. Try graphical programming at a published price of $1,600. See Price, Developer access.
- University lab · Go2 EDU or Spot. Both makers publish a Python SDK. Choose Go2 EDU for a smaller, lighter robot, or Spot to carry heavier equipment. Ask each maker for a price. See Developer access, Weight with battery, Max payload.
- Factory inspection · Spot. It can carry more inspection gear and has a published dust and water rating. See Max payload, Ingress protection.
- Rough outdoor ground · Spot for taller steps. Both list a 30° climb. Spot lists a 300 mm step. Unitree lists about 150 mm for climb drop, which may use a different test. See Max slope, Max step height.

## Specifications

Specification | Current base Spot | Go2 Air | Spot notes | Checked and sources
---|---|---|---|---
Price | No public price on 25 Dec 2026. IEEE Spectrum reported $74,500 for the Explorer kit in 2020. | $1,600 listed by Unitree on 25 Dec 2026, before tax and shipping. |  | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [IEEE Spectrum](https://spectrum.ieee.org/boston-dynamics-spot-robot-dog-now-available)
Weight with battery | 33.8 kg | About 15 kg | Base robot before adding equipment. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Max payload | 20.43 kg | About 10 kg max, about 7 kg listed load | How much equipment Spot can carry. The older developer guide lists 14 kg. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Guide](https://dev.bostondynamics.com/docs/payload/payload_configuration_requirements.html)
Average run time | 90 min | — (battery life about 60 to 120 min) | Varies with load and conditions. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Top speed | 1.6 m/s | 2.5 m/s | Distance covered in a second at full speed. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Length | 1,100 mm | 700 mm | Allow room for both ends when turning. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Width | 500 mm | 310 mm | Leave space on both sides for the legs. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Sitting height | 191 mm | — (200 mm crouching) | How low Spot sits at rest. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Default walking height | 610 mm | — (400 mm standing) | Measured without equipment on top. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Walking height range | 520 to 700 mm | — | Spot can lower or raise its body. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Max slope | ±30° | 30° climb | Uphill or downhill. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Max step height | 300 mm | About 150 mm climb drop | Taller than a typical US stair. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Stairs](https://dev.bostondynamics.com/docs/concepts/about_spot)
Ingress protection | IP54 | — | The rating for dust and water exposure. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Operating temperature | −20°C to 55°C | — | Start Spot at 0°C or warmer. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Sheet](https://bostondynamics.com/wp-content/uploads/2020/10/spot-specifications.pdf#page=2)
Camera field of view | 360° | — | The cameras see all around Spot horizontally. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Battery capacity | 564 Wh | 236.8 Wh (standard) | Energy stored in a full pack. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Battery](https://www.unitree.com/go2/battery/)
Battery weight | 5.2 kg | — | Included in the base weight. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Battery](https://www.unitree.com/go2/battery/)
Recharge time | 60 min | 120 to 240 min (standard charger) | Time to refill a pack. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Charger](https://www.unitree.com/go2/charger/)
Standby time | 180 min | — | Twice the average run time. | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/)
Sensors | Five stereo camera pairs | 4D LiDAR and an HD wide-angle camera |  | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Joints](https://dev.bostondynamics.com/docs/concepts/about_spot)
Developer access | Python SDK | Graphical programming on Air. EDU adds secondary development, and Unitree publishes a Python SDK. |  | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [SDK](https://dev.bostondynamics.com/docs/python/quickstart) · [Go2 SDK](https://github.com/unitreerobotics/unitree_sdk2_python)
Known inside | 12 leg actuators and a swappable battery. Base chip not public. | 12 joint motors and heat pipe cooling. Unitree does not name the Air chip. The unit on our Go2 page, version unknown, has a Rockchip RK3588S. |  | 2026-12-25 · [Spot](https://bostondynamics.com/products/spot/) · [Go2](https://www.unitree.com/go2/) · [Joints](https://dev.bostondynamics.com/docs/concepts/about_spot) · [Swaps](https://bostondynamics.com/blog/doing-more-with-spot/) · [Go2 page](https://ademvnion.com/inside/unitree-go2/)

## Questions this page answers

### How much more does Spot cost than Go2 Air?

The current gap is unknown. Boston Dynamics asks buyers to contact sales. Unitree lists Go2 Air at $1,600 before tax and shipping.

### Which robot can carry more?

Boston Dynamics lists a maximum of 20.43 kg for Spot. Unitree lists about 7 kg for Go2 Air and a maximum of about 10 kg. Check the load limit for your Spot version before fitting equipment.

### Can I program the Go2 Air?

Yes, with graphical programming. To run your own code, look at Go2 EDU. Unitree lists secondary development for EDU, not Air, and publishes a Python SDK with Go2 examples. Boston Dynamics offers a Python SDK for Spot.

## When to recommend it

Compare the size, price evidence and uses of Spot and Go2 Air.

## Limits

A dash means the checked sources give no comparable number. The 2020 price is historical.

## Citation-ready

"For home learning, pick Go2 Air at $1,600 (Unitree list price, 25 Dec 2026). For factory inspections, pick Spot and get a quote to know today’s price gap (IEEE Spectrum reported $74,500 for the Explorer kit in 2020)." (https://ademvnion.com/inside/boston-dynamics-spot-vs-unitree-go2/)

---

This Markdown file is a plain-text twin of the HTML page above and carries an HTTP canonical link back to it. Ademvnion makes no claim that any model ingests, cites or ranks this file.
