#target photoshop

(function () {
    // Las guías quedan en el PSD y Photoshop las excluye al exportar la imagen.
    var previousUnits = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;
    try {
        var canvas = app.documents.add(1920, 1920, 72, "DJEZSHADOW - Portada adaptable", NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
        canvas.activeLayer.name = "Coloca tu imagen aqui";
        var coordinates = [420, 540, 1380, 1500];
        // 420 / 1500: recortes 9:16 y 16:9. 540 / 1380: zona segura de 840 x 840.
        for (var index = 0; index < coordinates.length; index++) {
            canvas.guides.add(Direction.VERTICAL, new UnitValue(coordinates[index], "px"));
            canvas.guides.add(Direction.HORIZONTAL, new UnitValue(coordinates[index], "px"));
        }
    } finally {
        app.preferences.rulerUnits = previousUnits;
    }
}());
