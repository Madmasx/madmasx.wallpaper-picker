import QtQuick 6.11

Item {
  id: orbRoot

  // Props equivalentes al componente <Orb /> de React Bits
  property color color1: "#9c43fe"
  property color color2: "#4cc2e9"
  property color color3: "#101499"
  property color backgroundColor: "#05050a"
  property real size: 0.92
  property real glow: 1.0
  property real bleed: 1.0
  property real wobble: 1.0
  property real highlight: 1.0
  property real trail: 1.0
  property real tiltX: 0.0
  property real tiltY: 0.0
  property real speed: 1.0
  property real hoverIntensity: 1.0
  property bool rotateOnHover: true
  property bool forceHoverState: false
  property bool followCursor: true
  property bool clickPulse: true
  property bool intro: true
  property real effectOpacity: 1.0
  property bool paused: false
  property bool interactive: true

  // Estado interno de física y animación
  property real _time: 0
  property real _swirl: 0
  property real _orbit: 0
  property real _echo: 1
  property real _rotation: 0
  property real _hover: 0
  property real _near: 0
  property real _reachX: 0
  property real _reachY: 0
  property real _reachSpeedX: 0
  property real _reachSpeedY: 0
  property real _pulse: 0
  property real _pulseSpeed: 0
  property real _kick: intro ? 2.5 : 0
  property real _reveal: intro ? 0 : 1

  property real _ptrX: 0
  property real _ptrY: 0
  property bool _ptrInside: false

  readonly property real _introSeconds: 1.1
  readonly property real _focal: 3.2

  function _clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v))
  }

  function _toOrb(x, y) {
    var w = Math.max(1, orbRoot.width)
    var h = Math.max(1, orbRoot.height)
    var side = Math.min(w, h)
    var sz = _clamp(orbRoot.size, 0.1, 3.0)
    var sc = 1.0 / (sz * (1.0 + orbRoot._pulse))
    var ux = ((x - w * 0.5) / side) * 2.0 * sc
    var uy = ((h * 0.5 - y) / side) * 2.0 * sc
    if (orbRoot.tiltX !== 0 || orbRoot.tiltY !== 0) {
      var ax = (-orbRoot.tiltX * Math.PI) / 180.0
      var ay = (orbRoot.tiltY * Math.PI) / 180.0
      var cx = Math.cos(ax), sx = Math.sin(ax)
      var cy = Math.cos(ay), sy = Math.sin(ay)
      var nx = sy * cx, ny = -sx, nz = cy * cx
      var rx = ux, ry = uy, rz = -orbRoot._focal
      var denom = nx * rx + ny * ry + nz * rz
      var t = -(nz * orbRoot._focal) / (Math.abs(denom) > 0.00001 ? denom : -0.00001)
      if (t <= 0) return [99, 99]
      var qx = rx * t, qy = ry * t, qz = orbRoot._focal + rz * t
      ux = qx * cy - qz * sy
      uy = qx * sy * sx + qy * cx + qz * cy * sx
    }
    var sn = Math.sin(orbRoot._rotation)
    var cs = Math.cos(orbRoot._rotation)
    return [cs * ux - sn * uy, sn * ux + cs * uy]
  }

  function triggerPulse(x, y) {
    if (!orbRoot.clickPulse || orbRoot.paused) return
    var pt = _toOrb(x, y)
    if (Math.hypot(pt[0], pt[1]) > 1.15) return
    orbRoot._pulseSpeed += 0.9
    orbRoot._kick = 2.2
    orbRoot._echo = 0
  }

  function resetIntro() {
    orbRoot._kick = orbRoot.intro ? 2.5 : 0
    orbRoot._reveal = orbRoot.intro ? 0 : 1
  }

  FrameAnimation {
    running: orbRoot.visible && !orbRoot.paused && orbRoot.width > 0 && orbRoot.height > 0
    onTriggered: {
      var dt = orbRoot._clamp(frameTime, 0.0005, 0.05)
      var pt = orbRoot._toOrb(orbRoot._ptrX, orbRoot._ptrY)
      var px = pt[0], py = pt[1]
      var dist = Math.hypot(px, py)
      var region = orbRoot._ptrInside ? orbRoot._clamp((1.45 - dist) / 0.4, 0, 1) : 0
      var zone = region * region * (3.0 - 2.0 * region)
      var aimed = zone * orbRoot._clamp((dist - 0.15) / 0.45, 0, 1)
      var nearFlag = zone > 0.5
      var target = orbRoot.forceHoverState ? 1.0 : zone
      var hi = Math.max(0, orbRoot.hoverIntensity)

      orbRoot._hover += (target - orbRoot._hover) * (1.0 - Math.exp(-dt / 0.16))
      var reach = 0.075 * hi * aimed
      var goalX = dist > 0.0001 ? (px / dist) * reach : 0
      var goalY = dist > 0.0001 ? (py / dist) * reach : 0
      orbRoot._reachSpeedX += (70.0 * (goalX - orbRoot._reachX) - 7.0 * orbRoot._reachSpeedX) * dt
      orbRoot._reachSpeedY += (70.0 * (goalY - orbRoot._reachY) - 7.0 * orbRoot._reachSpeedY) * dt
      orbRoot._reachX += orbRoot._reachSpeedX * dt
      orbRoot._reachY += orbRoot._reachSpeedY * dt
      orbRoot._near += (aimed * hi - orbRoot._near) * (1.0 - Math.exp(-dt / 0.12))

      var step = dt * orbRoot.speed
      orbRoot._time += step
      orbRoot._swirl += step * 2.0 * (1.0 + orbRoot._kick)
      orbRoot._echo = Math.min(1.0, orbRoot._echo + dt / 1.2)
      if (orbRoot.rotateOnHover) orbRoot._rotation += dt * 0.3 * orbRoot._hover

      var aim = Math.atan2(py, px)
      if (orbRoot.followCursor && nearFlag) {
        var delta = Math.atan2(Math.sin(aim - orbRoot._orbit), Math.cos(aim - orbRoot._orbit))
        orbRoot._orbit += delta * (1.0 - Math.exp(-dt * 6.0))
      } else {
        orbRoot._orbit -= step
      }
      orbRoot._orbit = Math.atan2(Math.sin(orbRoot._orbit), Math.cos(orbRoot._orbit))

      orbRoot._pulseSpeed += (-170.0 * orbRoot._pulse - 11.0 * orbRoot._pulseSpeed) * dt
      orbRoot._pulse += orbRoot._pulseSpeed * dt
      orbRoot._kick *= Math.exp(-dt * 2.5)

      if (!orbRoot.intro) orbRoot._reveal = 1.0
      else if (orbRoot._reveal < 1.0) orbRoot._reveal = Math.min(1.0, orbRoot._reveal + dt / orbRoot._introSeconds)
    }
  }

  ShaderEffect {
    id: fx
    anchors.fill: parent
    fragmentShader: Qt.resolvedUrl("shaders/orb.frag.qsb")

    // Colors -> vec4
    property color uBackground: orbRoot.backgroundColor
    property color uColor1: orbRoot.color1
    property color uColor2: orbRoot.color2
    property color uColor3: orbRoot.color3

    // Vec2s
    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uReach: Qt.vector2d(orbRoot._reachX, orbRoot._reachY)
    property vector2d uEcho: Qt.vector2d(
      orbRoot._echo * 0.55,
      orbRoot._echo < 1.0 ? (1.0 - orbRoot._echo) * (1.0 - orbRoot._echo) : 0.0
    )
    property vector2d uTilt: Qt.vector2d(
      (-orbRoot._clamp(orbRoot.tiltX, -70, 70) * Math.PI) / 180.0,
      (orbRoot._clamp(orbRoot.tiltY, -70, 70) * Math.PI) / 180.0
    )

    // Floats
    property real uTime: orbRoot._time
    property real uRotation: orbRoot._rotation
    property real uNear: orbRoot._near
    property real uAwake: orbRoot._hover * Math.max(0, orbRoot.hoverIntensity) * 0.18
    property real uScale: {
      var r = orbRoot._reveal
      var back = r - 1.0
      var grow = 1.0 + 2.2 * back * back * back + 1.2 * back * back
      var sz = orbRoot._clamp(orbRoot.size, 0.1, 3.0)
      return 1.0 / (sz * (1.0 + orbRoot._pulse) * (0.62 + 0.38 * grow))
    }
    property real uWobble: Math.max(0, orbRoot.wobble)
    property real uGlow: orbRoot._clamp(orbRoot.glow, 0.1, 5.0)
    property real uBleed: orbRoot._clamp(orbRoot.bleed, 0.0, 4.0)
    property real uHighlight: Math.max(0, orbRoot.highlight)
    property real uSwirl: orbRoot._swirl
    property real uOrbit: orbRoot._orbit
    property real uReveal: {
      var rv = Math.min(1.0, orbRoot._reveal / 0.55)
      return rv * rv * (3.0 - 2.0 * rv)
    }
    property real uOpacity: orbRoot._clamp(orbRoot.effectOpacity, 0.0, 1.0)
    property real uTrail: Math.max(0, orbRoot.trail)
  }

  MouseArea {
    anchors.fill: parent
    enabled: orbRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      orbRoot._ptrX = mouse.x
      orbRoot._ptrY = mouse.y
      orbRoot._ptrInside = true
    }
    onEntered: orbRoot._ptrInside = true
    onExited: orbRoot._ptrInside = false
    onPressed: function(mouse) {
      orbRoot._ptrX = mouse.x
      orbRoot._ptrY = mouse.y
      orbRoot._ptrInside = true
      orbRoot.triggerPulse(mouse.x, mouse.y)
      mouse.accepted = false
    }
  }
}
