import QtQuick
import qs.Ui
import qs.Commons as Commons

BarWidget {
  id: root
  moduleName: "madmasx.wallpaper-picker"

  // Mismo directorio de catálogos que el panel: el tooltip sigue el idioma
  // elegido en Omarchy.
  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  // Soporta barras horizontales y verticales (izquierda/derecha) en Omarchy 4.5+.
  implicitWidth: root.vertical ? root.barSize : button.implicitWidth
  implicitHeight: root.vertical ? Math.max(button.implicitHeight, 26) : root.barSize

  readonly property bool opened: panelLoader.item
    ? panelLoader.item.opened === true
    : false

  function open() {
    if (panelLoader.item && panelLoader.item.open)
      panelLoader.item.open()
  }

  function close() {
    if (panelLoader.item && panelLoader.item.close)
      panelLoader.item.close()
  }

  function toggle() {
    if (panelLoader.item && panelLoader.item.toggle)
      panelLoader.item.toggle()
  }

  function injectPanel() {
    var target = panelLoader.item
    if (!target) return
    if ("bar" in target) target.bar = root.bar
  }

  onBarChanged: injectPanel()

  Loader {
    id: panelLoader
    active: true
    source: Qt.resolvedUrl("WallpaperManager.qml")
    visible: false
    onLoaded: {
      root.injectPanel()
      Qt.callLater(root.injectPanel)
    }
  }

  WidgetButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: "󰸌"
    horizontalMargin: root.vertical ? 0 : 7.5
    tooltipText: strings.t("widget.tooltip")
    onPressed: function(b) {
      if (!root.bar) return
      if (b === Qt.LeftButton) root.toggle()
    }
  }
}
