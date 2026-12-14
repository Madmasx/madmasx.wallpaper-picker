import QtQuick 6.11

Item {
  id: ghRoot

  property color backgroundColor: "#05060c"
  property color color0: "#1e3fd8"
  property color color1: "#38bdf8"
  property color color2: "#f6f8ff"
  // 0=horizon, 1=aurora ribbon, 2=eclipse
  property int mode: 0
  property real cellPx: 18.0
  property real speed: 1.0
  property real glow: 1.0
  property bool paused: false
  property bool interactive: true

  property real _time: 0.0
  property real _ptrX: 0.5
  property real _ptrY: 0.5
  property bool _ptrInside: false
  property real _mouseX: 0.5
  property real _mouseY: 0.5
  property real _presence: 0.0

  property int _clkCursor: 0
  property vector4d _c0: Qt.vector4d(0, 0, 9, 0)
  property vector4d _c1: Qt.vector4d(0, 0, 9, 0)
  property real _age0: 9
  property real _age1: 9

  function _toUv(x, y) {
    var w = Math.max(1, ghRoot.width)
    var h = Math.max(1, ghRoot.height)
    return [x / w, 1.0 - y / h]
  }

  function addWave(x, y) {
    if (ghRoot.paused) return
    var u = _toUv(x, y)
    if (ghRoot._clkCursor === 0) {
      ghRoot._age0 = 0
      ghRoot._c0 = Qt.vector4d(u[0], u[1], 0, 1)
    } else {
      ghRoot._age1 = 0
      ghRoot._c1 = Qt.vector4d(u[0], u[1], 0, 1)
    }
    ghRoot._clkCursor = (ghRoot._clkCursor + 1) % 2
  }

  Image {
    id: atlasImg
    source: Qt.resolvedUrl("shaders/ascii_atlas.png")
    visible: false
    smooth: true
    mipmap: true
  }

  property real _lastMs: 0.0
  readonly property bool _boostFps: ghRoot.interactive && (ghRoot._ptrInside || ghRoot._age0 < 2.2 || ghRoot._age1 < 2.2)

  Timer {
    running: ghRoot.visible && !ghRoot.paused && ghRoot.width > 0 && ghRoot.height > 0
    repeat: true
    interval: !ghRoot.interactive ? 66 : (ghRoot._boostFps ? 16 : 33)
    onRunningChanged: ghRoot._lastMs = running ? Date.now() : 0.0
    onTriggered: {
      var now = Date.now()
      var dt = ghRoot._lastMs > 0 ? Math.min(0.08, Math.max(0.004, (now - ghRoot._lastMs) / 1000.0)) : 0.033
      ghRoot._lastMs = now
      ghRoot._time += dt

      var follow = 1.0 - Math.exp(-dt / 0.09)
      if (ghRoot._ptrInside) {
        var u = ghRoot._toUv(ghRoot._ptrX, ghRoot._ptrY)
        ghRoot._mouseX += (u[0] - ghRoot._mouseX) * follow
        ghRoot._mouseY += (u[1] - ghRoot._mouseY) * follow
      }
      ghRoot._presence += ((ghRoot._ptrInside ? 1.0 : 0.0) - ghRoot._presence) * (1.0 - Math.exp(-dt / 0.3))

      if (ghRoot._age0 < 2.2) {
        ghRoot._age0 += dt
        ghRoot._c0 = ghRoot._age0 >= 2.2 ? Qt.vector4d(0, 0, 9, 0) : Qt.vector4d(ghRoot._c0.x, ghRoot._c0.y, ghRoot._age0, 1)
      }
      if (ghRoot._age1 < 2.2) {
        ghRoot._age1 += dt
        ghRoot._c1 = ghRoot._age1 >= 2.2 ? Qt.vector4d(0, 0, 9, 0) : Qt.vector4d(ghRoot._c1.x, ghRoot._c1.y, ghRoot._age1, 1)
      }
    }
  }

  ShaderEffect {
    anchors.fill: parent
    fragmentShader: Qt.resolvedUrl("shaders/glyphhorizon.frag.qsb")

    property var uAtlas: atlasImg

    property color uBackground: ghRoot.backgroundColor
    property color uColor0: ghRoot.color0
    property color uColor1: ghRoot.color1
    property color uColor2: ghRoot.color2
    property vector4d uClick0: ghRoot._c0
    property vector4d uClick1: ghRoot._c1

    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uMouse: Qt.vector2d(ghRoot._mouseX, ghRoot._mouseY)

    property real uTime: ghRoot._time
    property real uSpeed: Math.max(0.0, ghRoot.speed)
    property real uMode: ghRoot.mode
    property real uCellPx: Math.max(8.0, ghRoot.cellPx)
    property real uGlow: Math.min(2.0, Math.max(0.0, ghRoot.glow))
    property real uMousePresence: ghRoot._presence
  }

  MouseArea {
    anchors.fill: parent
    enabled: ghRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      ghRoot._ptrX = mouse.x
      ghRoot._ptrY = mouse.y
      ghRoot._ptrInside = true
    }
    onEntered: ghRoot._ptrInside = true
    onExited: ghRoot._ptrInside = false
    onPressed: function(mouse) {
      ghRoot._ptrX = mouse.x
      ghRoot._ptrY = mouse.y
      ghRoot._ptrInside = true
      ghRoot.addWave(mouse.x, mouse.y)
      mouse.accepted = false
    }
  }
}
