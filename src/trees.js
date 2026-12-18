// 从树冠腹面到向阳的嫩梢。先给整株选色，再沿树冠的高度取色。
const leaves = {
  pine: [
    [0x14302b, 0x1c4134, 0x24513d, 0x356548, 0x4c7952, 0x739459],
    [0x142f2c, 0x1a403a, 0x205047, 0x2b6254, 0x437b62, 0x619071],
    [0x1a3229, 0x234732, 0x335939, 0x456e43, 0x628446, 0x84a05a]
  ],
  broad: [
    [0x1d3e2e, 0x2b5431, 0x3d6a39, 0x548240, 0x76a148, 0xa6c85e],
    [0x173e31, 0x225a40, 0x307548, 0x479052, 0x65a951, 0x8dbc57],
    [0x29452a, 0x425d30, 0x59783c, 0x739043, 0x94af50, 0xc0cf69]
  ],
  maple: [
    [0x66251f, 0x8c3024, 0xaf3c26, 0xd5522b, 0xf07634, 0xffad47],
    [0x642327, 0x82242a, 0xa72b27, 0xc93c2a, 0xe7572d, 0xfe833c],
    [0x7a3822, 0x9e4521, 0xc15b21, 0xe47524, 0xf99832, 0xffc54e]
  ],
  gold: [
    [0x79521d, 0x9c6e1c, 0xc78f1b, 0xe9b521, 0xffd541, 0xffed89],
    [0x775225, 0xa56920, 0xd68919, 0xf6a922, 0xffc43a, 0xffe477]
  ]
}

export function tree(b, x, y, z, h, type, r) {
  const choices = leaves[type] || leaves.broad
  const p = choices[Math.floor(r() * choices.length)]
  const yaw = r() * Math.PI * 2, c = Math.cos(yaw), s = Math.sin(yaw)
  const wood = type === 'pine' ? 0x51372a : 0x62402a
  const bark = r() < .5 ? 0x412d27 : 0x372c25
  const spread = .86 + r() * .14
  const width = (.034 + .018 * r()) * (h < 6 ? 1.17 : 1)
  // 局部空间中按树高归一化，树冠的角点也不能侵入相邻的道路。
  function block(u, v, bottom, top, w, d, color, lod = 0) {
    const radius = Math.hypot(Math.abs(u) + w * .5, Math.abs(v) + d * .5)
    const size = h * Math.min(spread, .369 / radius)
    b(x + (u * c + v * s) * size, y + h * (bottom + top) * .5,
      z + (v * c - u * s) * size, size * w, h * (top - bottom),
      size * d, color, 0, lod, yaw)
  }
  // 叶簇的明暗边缘与主体相交，让近景细节随可见距离增减时保留完整剪影。
  function clump(u, v, bottom, top, w, d, shade) {
    block(u, v, bottom, top, w, d, p[shade])
    const side = (u || r() - .5) > 0 ? 1 : -1
    const depth = (v || r() - .5) > 0 ? 1 : -1
    const edge = u + side * w * (.25 + r() * .15)
    const front = v + depth * d * (.15 + r() * .26)
    const step = Math.min(.055, (top - bottom) * .34)
    block(edge, front, top - step * 1.25, Math.min(1, top + step * .56),
      w * (.47 + .23 * r()), d * (.42 + .19 * r()), p[shade + 1], 1)
    block(u - side * w * .22, front, bottom - step * .5, bottom + step * 1.31,
      w * .37, d * .44, p[shade - 1], 2)
  }

  // 根脚、树皮与木质部。树干略入地，根部在坡面也能咬合。
  block(0, 0, -.075, .117, width * 1.54, width * 1.46, bark, 1)
  block(.007, -.006, -.026, .191, width * 1.22, width * 1.17, wood, 2)
  block(-.031, .004, -.01, .045, .10, .024, wood, 2)
  block(.006, .036, -.01, .059, .026, .09, bark, 2)

  if (type === 'pine' && r() < .40) {
    // 斜出岩缝的迎客松。两折主干、长横枝及三个错开的扁平树冠。
    const bend = .072 + .064 * r(), tier = .46 + .055 * r()
    block(0, 0, -.07, .37, width * 1.15, width, bark)
    block(bend / 2, 0, .327, .393, bend + width, width * .946, wood)
    block(bend, 0, .376, .91, width * .9, width * .88, bark)
    block((bend - .193) / 2, 0, tier - .026, tier + .014, bend + .20, .032, wood)
    clump(-.144, 0, tier, tier + .097, .318, .25, 1)
    block((bend + .236) / 2, 0, .645, .68, .245 - bend, .036, wood)
    clump(.16, .036, .665, .774, .286, .225, 2)
    clump(.044, -.015, .831, .946, .41, .315, 3)
    block(.064, -.035, .93, 1, .231, .18, p[4])
    clump(-.033, -.138, .716, .803, .226, .20, 2)
    // 中段枝杈通往背侧叶簇。
    block(bend, -.084, .699, .736, .032, .19, bark, 1)
    block(bend / 2, -.158, .721, .762, bend + .05, .031, wood, 1)
    block(-.113, 0, tier - .09, tier, .03, .033, bark, 1)
    block(-.113, .002, tier - .11, tier - .062, .086, .092, p[1], 1)
    block(.104, -.069, .94, .998, .182, .139, p[5], 2)
  } else if (type === 'pine') {
    // 林间杉，顶梢窄，低枝有疏密。阶梯状外轮廓保留在远景。
    const base = .188 + .154 * r()
    const taper = .75 + .25 * r()
    block(0, 0, -.06, .944, width, width, bark)
    for (let i = 0; i < 5; i++) {
      const t = (1 - base) / 5.44
      const size = taper * (.434 - .072 * i)
      const u = (i % 2 ? 1 : -1) * size * (.05 + .116 * r())
      const v = (r() - .5) * size * .29
      const low = base + t * i
      clump(u, v, low, low + t * (1.02 + r() * .12),
        size, size * (.78 + .19 * r()), 1 + Math.floor(i * .78))
      if (i === 0 || i === 2) {
        block(-u * 1.65, -size * .223, low + .009, low + t * .767, size * .68, size * .563, p[1 + i / 2])
      }
    }
    block(0, .002, .919, 1, .057, .062, p[4])
    block(0, 0, base - .021, base + .023, .216, .018, wood, 1)
  } else {
    // 银杏的侧枝上举，枫树横展，阔叶树叶团更丰满。
    const ginkgo = type === 'gold', maple = type === 'maple'
    const base = (ginkgo ? .366 : maple ? .341 : .286) + .075 * r()
    const reach = ginkgo ? .114 : .151 + .029 * r()
    const left = ginkgo ? .834 : .658 + .083 * r()
    const right = ginkgo ? .885 : .732 + .104 * r()
    const depth = ginkgo ? .229 : .28
    block(0, 0, -.066, .74, width, width, wood)
    block(-.008, 0, base - .02, base + .026, reach * 1.88, .036, bark)
    block(-reach * .83, 0, base, .55, .03, .034, wood)
    clump(.006, -.006, base + .064, .884, depth * 1.29, depth * 1.12, 2)
    clump(-reach, -.017, base + .014, left, depth * .94, depth, 1)
    clump(reach, .022, base + .077, right, depth, depth * .905, 3)
    clump(-.038, depth * .542, base + .055, .749, depth, depth * .87, 2)
    clump(.019, -depth * .505, base + .132, .838, depth * 1.07, depth * .85, 3)
    clump(-.036, .016, .793, .952, depth * 1.173, depth * 1.113, 4)
    block(-.016, -.009, .939, 1, depth * .628, depth * .655, p[4])
    block(reach * .77, 0, base, base + .13, .031, .03, wood, 1)
    block(-.014, .069, base + .025, base + .071, .026, .152, bark, 1)
    block(-.077, -.044, .932, .997, .138, .128, p[5], 1)
  }
}
