import QtQuick 6.11

Item {
  id: haloRoot

  property color backgroundColor: "#05050a"
  property color colorA: "#9c43fe"
  property color colorB: "#4cc2e9"
  property color colorC: "#101499"
  property real speed: 1.0
  property real ringRadius: 0.72
  property real glow: 1.0
  property bool paused: false
  property bool interactive: true

  property real _time: 2.5
  property real _orbit: 0.9
  property real _ptrX: 0.0
  property real _ptrY: 0.0
  property bool _ptrInside: false
  property real _mouseX: 0.0
  property real _mouseY: 0.0
  property real _presence: 0.0
  property real _pulseAge: 9.0
  property bool _pulseActive: false

  function _toNorm(x, y) {
    var w = Math.max(1, haloRoot.width)
    var h = Math.max(1, haloRoot.height)
    var side = Math.min(w, h)
    return [((x - w * 0.5) / side) * 2.0, ((h * 0.5 - y) / side) * 2.0]
  }

  function triggerPulse() {
    if (haloRoot.paused) return
    haloRoot._pulseAge = 0.0
    haloRoot._pulseActive = true
  }

  property real _lastMs: 0.0
  readonly property bool _boostFps: haloRoot.interactive && (haloRoot._ptrInside || haloRoot._pulseActive)

  Timer {
    running: haloRoot.visible && !haloRoot.paused && haloRoot.width > 0 && haloRoot.height > 0
    repeat: true
    interval: !haloRoot.interactive ? 66 : (haloRoot._boostFps ? 16 : 33)
    onRunningChanged: haloRoot._lastMs = running ? Date.now() : 0.0
    onTriggered: {
      var now = Date.now()
      var dt = haloRoot._lastMs > 0 ? Math.min(0.08, Math.max(0.004, (now - haloRoot._lastMs) / 1000.0)) : 0.033
      haloRoot._lastMs = now
      haloRoot._time += dt

      var follow = 1.0 - Math.exp(-dt / 0.1)
      if (haloRoot._ptrInside) {
        var pt = haloRoot._toNorm(haloRoot._ptrX, haloRoot._ptrY)
        haloRoot._mouseX += (pt[0] - haloRoot._mouseX) * follow
        haloRoot._mouseY += (pt[1] - haloRoot._mouseY) * follow
      }
      haloRoot._presence += ((haloRoot._ptrInside ? 1.0 : 0.0) - haloRoot._presence) * (1.0 - Math.exp(-dt / 0.25))

      if (haloRoot._pulseActive) {
        haloRoot._pulseAge += dt
        if (haloRoot._pulseAge >= 1.6) haloRoot._pulseActive = false
      }

      var mDist = Math.hypot(haloRoot._mouseX, haloRoot._mouseY)
      if (haloRoot._ptrInside && mDist < 1.35) {
        var aim = Math.atan2(haloRoot._mouseY, haloRoot._mouseX)
        var delta = Math.atan2(Math.sin(aim - haloRoot._orbit), Math.cos(aim - haloRoot._orbit))
        haloRoot._orbit += delta * (1.0 - Math.exp(-dt * 5.5))
      } else {
        haloRoot._orbit -= dt * haloRoot.speed * 0.95
      }
      haloRoot._orbit = Math.atan2(Math.sin(haloRoot._orbit), Math.cos(haloRoot._orbit))
    }
  }

  ShaderEffect {
    // 0.7x internal resolution: ~51% fewer GPU pixels, visually identical for smooth optical glow
    readonly property real renderScale: haloRoot.interactive ? 0.7 : 1.0
    width: Math.max(1, Math.round(parent.width * renderScale))
    height: Math.max(1, Math.round(parent.height * renderScale))
    anchors.centerIn: parent
    scale: 1.0 / renderScale
    smooth: true
    fragmentShader: Qt.resolvedUrl("shaders/haloring.frag.qsb")

    property color uBackground: haloRoot.backgroundColor
    property color uColorA: haloRoot.colorA
    property color uColorB: haloRoot.colorB
    property color uColorC: haloRoot.colorC

    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uMouse: Qt.vector2d(haloRoot._mouseX, haloRoot._mouseY)

    property real uTime: haloRoot._time
    property real uSpeed: Math.max(0.0, haloRoot.speed)
    property real uRadius: Math.min(1.1, Math.max(0.3, haloRoot.ringRadius))
    property real uGlow: Math.min(2.0, Math.max(0.25, haloRoot.glow))
    property real uMousePresence: haloRoot._presence
    property real uPulseAge: haloRoot._pulseAge
    property real uPulseActive: haloRoot._pulseActive ? 1.0 : 0.0
    property real uOrbit: haloRoot._orbit
  }

  MouseArea {
    anchors.fill: parent
    enabled: haloRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      haloRoot._ptrX = mouse.x
      haloRoot._ptrY = mouse.y
      haloRoot._ptrInside = true
    }
    onEntered: haloRoot._ptrInside = true
    onExited: haloRoot._ptrInside = false
    onPressed: function(mouse) {
      haloRoot._ptrX = mouse.x
      haloRoot._ptrY = mouse.y
      haloRoot._ptrInside = true
      haloRoot.triggerPulse()
      mouse.accepted = false
    }
  }
}
