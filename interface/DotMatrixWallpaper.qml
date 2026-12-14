import QtQuick 6.11

Item {
  id: dmRoot

  property color backgroundColor: "#06060b"
  property color colorA: "#B497CF"
  property color colorB: "#e0c3fc"
  property real speed: 1.0
  property real cellPx: 14.0
  // 0=rounded square, 1=circle, 2=diamond, 3=cross
  property int shape: 0
  property real glow: 1.0
  property real autoRipple: 0.0
  property bool paused: false
  property bool interactive: true

  property real _time: 2.5
  property real _nextAuto: 1.8
  property real _ptrX: 0.0
  property real _ptrY: 0.0
  property bool _ptrInside: false
  property real _mouseX: 0.0
  property real _mouseY: 0.0
  property real _presence: 0.0

  property int _ripCursor: 0
  property vector4d _r0: Qt.vector4d(0, 0, 9, 0)
  property vector4d _r1: Qt.vector4d(0, 0, 9, 0)
  property vector4d _r2: Qt.vector4d(0, 0, 9, 0)
  property real _age0: 9
  property real _age1: 9
  property real _age2: 9

  function addRipple(x, y) {
    if (dmRoot.paused) return
    var idx = dmRoot._ripCursor
    if (idx === 0) { dmRoot._age0 = 0; dmRoot._r0 = Qt.vector4d(x, y, 0, 1) }
    else if (idx === 1) { dmRoot._age1 = 0; dmRoot._r1 = Qt.vector4d(x, y, 0, 1) }
    else { dmRoot._age2 = 0; dmRoot._r2 = Qt.vector4d(x, y, 0, 1) }
    dmRoot._ripCursor = (idx + 1) % 3
  }

  property real _lastMs: 0.0
  readonly property bool _boostFps: dmRoot.interactive && (dmRoot._ptrInside || dmRoot._age0 < 3.0 || dmRoot._age1 < 3.0 || dmRoot._age2 < 3.0)

  Timer {
    running: dmRoot.visible && !dmRoot.paused && dmRoot.width > 0 && dmRoot.height > 0
    repeat: true
    interval: !dmRoot.interactive ? 66 : (dmRoot._boostFps ? 16 : 33)
    onRunningChanged: dmRoot._lastMs = running ? Date.now() : 0.0
    onTriggered: {
      var now = Date.now()
      var dt = dmRoot._lastMs > 0 ? Math.min(0.08, Math.max(0.004, (now - dmRoot._lastMs) / 1000.0)) : 0.033
      dmRoot._lastMs = now
      dmRoot._time += dt

      if (dmRoot.autoRipple > 0) {
        dmRoot._nextAuto -= dt
        if (dmRoot._nextAuto <= 0) {
          dmRoot._nextAuto = dmRoot.autoRipple * (0.7 + Math.random() * 0.6)
          dmRoot.addRipple((0.15 + Math.random() * 0.7) * dmRoot.width, (0.15 + Math.random() * 0.7) * dmRoot.height)
        }
      }

      var follow = 1.0 - Math.exp(-dt / 0.09)
      if (dmRoot._ptrInside) {
        dmRoot._mouseX += (dmRoot._ptrX - dmRoot._mouseX) * follow
        dmRoot._mouseY += (dmRoot._ptrY - dmRoot._mouseY) * follow
      }
      dmRoot._presence += ((dmRoot._ptrInside ? 1.0 : 0.0) - dmRoot._presence) * (1.0 - Math.exp(-dt / 0.25))

      if (dmRoot._age0 < 3.0) {
        dmRoot._age0 += dt
        dmRoot._r0 = dmRoot._age0 >= 3.0 ? Qt.vector4d(0, 0, 9, 0) : Qt.vector4d(dmRoot._r0.x, dmRoot._r0.y, dmRoot._age0, 1)
      }
      if (dmRoot._age1 < 3.0) {
        dmRoot._age1 += dt
        dmRoot._r1 = dmRoot._age1 >= 3.0 ? Qt.vector4d(0, 0, 9, 0) : Qt.vector4d(dmRoot._r1.x, dmRoot._r1.y, dmRoot._age1, 1)
      }
      if (dmRoot._age2 < 3.0) {
        dmRoot._age2 += dt
        dmRoot._r2 = dmRoot._age2 >= 3.0 ? Qt.vector4d(0, 0, 9, 0) : Qt.vector4d(dmRoot._r2.x, dmRoot._r2.y, dmRoot._age2, 1)
      }
    }
  }

  ShaderEffect {
    anchors.fill: parent
    fragmentShader: Qt.resolvedUrl("shaders/dotmatrix.frag.qsb")

    property color uBackground: dmRoot.backgroundColor
    property color uColorA: dmRoot.colorA
    property color uColorB: dmRoot.colorB
    property vector4d uRipple0: dmRoot._r0
    property vector4d uRipple1: dmRoot._r1
    property vector4d uRipple2: dmRoot._r2

    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uMouse: Qt.vector2d(dmRoot._mouseX, dmRoot._mouseY)

    property real uTime: dmRoot._time
    property real uSpeed: Math.max(0.0, dmRoot.speed)
    property real uCellPx: Math.max(4.0, dmRoot.cellPx)
    property real uShape: dmRoot.shape
    property real uGlow: Math.min(2.0, Math.max(0.0, dmRoot.glow))
    property real uMousePresence: dmRoot._presence
  }

  MouseArea {
    anchors.fill: parent
    enabled: dmRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      dmRoot._ptrX = mouse.x
      dmRoot._ptrY = mouse.y
      dmRoot._ptrInside = true
    }
    onEntered: dmRoot._ptrInside = true
    onExited: dmRoot._ptrInside = false
    onPressed: function(mouse) {
      dmRoot._ptrX = mouse.x
      dmRoot._ptrY = mouse.y
      dmRoot._ptrInside = true
      dmRoot.addRipple(mouse.x, mouse.y)
      mouse.accepted = false
    }
  }
}
