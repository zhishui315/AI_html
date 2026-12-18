// 所有声音都由浏览器即时合成。第一次点按开启音景时才创建音频上下文。
export function createSound() {
  let ctx, master, wind, leaves, roar, spray, birds, crickets, chimes, echo
  let enabled = false, suspendTimer, elapsed = 0
  let nextBird = 0, nextCricket = 0, nextBell = 0
  let listener = { x: 0, y: 150, z: 250 }, time = 9
  const rand = (lo, hi) => lo + Math.random() * (hi - lo)
  const clamp = x => Math.max(0, Math.min(1, x))
  const fade = (p, v, tau = .34) => p.setTargetAtTime(v, ctx.currentTime, tau)

  function volume(value, output = master) {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(output)
    return node
  }

  function filter(type, frequency) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = frequency
    f.Q.value = .65
    return f
  }

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = volume(0, ctx.destination)
    // 两个通道互不相关。四层风水声共用一份白噪声，各自错开起点和速度。
    const noise = ctx.createBuffer(2, Math.floor(6.7 * ctx.sampleRate), ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const samples = noise.getChannelData(c)
      for (let i = 0; i < samples.length; i++) samples[i] = rand(-1, 1)
    }
    function band(bottom, top, rate) {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      source.playbackRate.value = rate
      const lp = filter('lowpass', top)
      const gain = volume(0)
      source.connect(filter('highpass', bottom)).connect(lp).connect(gain)
      source.start(0, rand(0, noise.duration))
      return { gain: gain.gain, cutoff: lp.frequency }
    }
    wind = band(52, 470, .837)
    leaves = band(390, 1850, .973)
    roar = band(42, 470, .913)
    spray = band(510, 4500, 1.027)
    birds = volume(0)
    crickets = volume(0)
    chimes = volume(1)
    // 岩壁反射只作用于鸟鸣和铜铃，延迟一次，避免连续的拖尾。
    echo = ctx.createDelay(.5)
    echo.delayTime.value = .246
    echo.connect(filter('lowpass', 2600)).connect(volume(.18))
    birds.connect(echo)
    chimes.connect(echo)
    nextBell = rand(10, 20)
    nextBird = rand(.35, 1.1)
    nextCricket = rand(.3, 1)
  }

  // 每组音符来自同一声源。包络两端归零，末音结束即释放声像节点。
  function voice(output, pan) {
    const space = ctx.createStereoPanner()
    space.pan.value = pan
    space.connect(output)
    let count = 0
    return (start, duration, level, f0, f1 = f0, f2 = f1, attack = .018) => {
      const osc = ctx.createOscillator()
      const amp = volume(0, space)
      const end = start + duration
      osc.frequency.setValueAtTime(f0, start)
      osc.frequency.exponentialRampToValueAtTime(f1, start + duration * .43)
      osc.frequency.exponentialRampToValueAtTime(f2, end)
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(level, start + attack)
      amp.gain.exponentialRampToValueAtTime(level * .003, end)
      osc.connect(amp)
      count++
      osc.onended = () => {
        osc.disconnect()
        amp.disconnect()
        if (--count === 0) space.disconnect()
      }
      osc.start(start)
      osc.stop(end)
    }
  }

  function bird(t) {
    const sing = voice(birds, rand(-.78, .78))
    const root = rand(1310, 2320), loud = rand(.011, .024)
    const tune = Math.random() < .5 ? [1, 1.24, 1.08, .91] : [1.14, .93, 1.06]
    for (const ratio of tune) {
      const f = root * ratio, length = rand(.14, .32)
      const glide = rand(1.06, 1.22)
      sing(t, length, loud, f * .89, f * glide, f * .8, .045)
      sing(t, length * .8, loud * .095, f * 1.78, f * glide * 2, f * 1.6)
      t += length * rand(.78, 1.4)
    }
  }

  function cricket(t) {
    const pulse = voice(crickets, rand(-.92, .92))
    const f = rand(2850, 3810), speed = rand(.043, .069), level = rand(.002, .005)
    const n = Math.floor(rand(3, 6))
    for (let i = 0; i < n; i++) {
      pulse(t + i * speed, speed * .85, level, f * .96, f, f * 1.01, .008)
    }
  }

  function bell(t) {
    const ring = voice(chimes, rand(-.57, .57))
    const f = [293.66, 329.63, 440, 493.88, 587.33][Math.floor(rand(0, 5))]
    const level = rand(.012, .022)
    for (const [ratio, strength, length] of [[1, 1, 5], [1.005, .35, 3], [2.72, .42, 2.8], [5.17, .15, .95]]) {
      ring(t, length, level * strength, f * ratio)
    }
  }

  function mix() {
    const t = ctx.currentTime
    const { x, y, z } = listener
    const day = clamp(.5 + 2.8 * Math.sin((time - 6) * Math.PI / 12))
    const high = clamp(y / 170)
    // 到整幅水帘的最短距离。水沫的高频在远处先衰减，低沉的水声传得更远。
    const d = Math.hypot(Math.max(0, Math.abs(x + 22) - 18), Math.max(0, -y, y - 95), z + 95)
    const near = 1 / (1 + (d / 42) ** 2)
    const gust = .53 + .24 * Math.sin(t * .47) + .16 * Math.sin(t * .213) + .07 * Math.sin(t * 1.03)
    fade(wind.gain, (.088 + .075 * high) * (.76 + .51 * gust))
    fade(wind.cutoff, 340 + 420 * gust)
    fade(leaves.gain, (.016 + .033 * gust) * (1 - .55 * high))
    fade(leaves.cutoff, 1220 + 1160 * gust)
    fade(roar.gain, .59 / (1 + (d / 68) ** 2))
    fade(spray.gain, .128 * near * (.94 + .11 * gust))
    fade(spray.cutoff, 1420 + 4120 * near)
    fade(birds.gain, day * (1 - .57 * high) * (1 - .6 * near))
    fade(crickets.gain, (1 - day) * (1 - .68 * high) * (1 - .75 * near))
    if (day > .05 && t >= nextBird) {
      bird(t + .02)
      const dawn = Math.exp(-(((time - 7) / 1.65) ** 2))
      nextBird = t + rand(3.8, 10) * (1 - .49 * dawn)
    }
    if (day < .95 && t >= nextCricket) {
      cricket(t + .02)
      nextCricket = t + rand(.48, 2.5)
    }
    if (t >= nextBell) {
      bell(t + .02)
      nextBell = t + rand(24, 55)
    }
  }

  return {
    async toggle() {
      clearTimeout(suspendTimer)
      enabled = !enabled
      try {
        if (!ctx) init()
        if (enabled) {
          await ctx.resume()
          if (enabled) {
            mix()
            fade(master.gain, .86, .21)
          }
        } else {
          fade(master.gain, 0, .04)
          suspendTimer = setTimeout(() => {
            if (!enabled) ctx.suspend().catch(() => {})
          }, 330)
        }
      } catch {
        enabled = false
        if (ctx) ctx.close().catch(() => {})
        ctx = null
      }
      return enabled
    },
    update(dt, position, hour) {
      listener = position
      time = hour
      elapsed += dt
      if (enabled && ctx && elapsed >= .12) {
        elapsed = 0
        mix()
      }
    }
  }
}
