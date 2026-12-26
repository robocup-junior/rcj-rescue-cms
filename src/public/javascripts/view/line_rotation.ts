declare var rotate: number;
declare function tile_size(): void;
// View page only: start with the map turned the way it is drawn largest (0° or 90°).
// The rotation is set directly, because tileRot() would also save it in the cookie
// that the judge and sign pages read.
angular.element(document).ready(function () {
  var scope = angular.element(document.body).scope() as angular.IScope & { width: number; length: number; sRotate: number };
  var stop = scope.$watchGroup(['width', 'length'], function (size) {
    if (!size[0] || !size[1]) return;
    stop();
    var area = document.querySelector<HTMLElement>('.tilearea')!;
    var areaWidth = area.clientWidth - parseFloat(getComputedStyle(area).paddingLeft) * 2;
    // Same space as tile_size() in sign/line_2026.js
    var areaHeight = window.innerHeight - 140;
    function tileSize(cols: number, rows: number) {
      return Math.min((areaWidth - 2 * cols) / cols, areaHeight / rows);
    }
    scope.sRotate = tileSize(scope.length, scope.width) > tileSize(scope.width, scope.length) ? 90 : 0;
    rotate = scope.sRotate;
    setTimeout(tile_size, 0);
  });
});

export {};
