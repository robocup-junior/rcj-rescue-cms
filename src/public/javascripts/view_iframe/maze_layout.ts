document.cookie = 'sRotate=0';
function tile_size() {
  $(function () {
      try {
          var mapTable = $('#mapTable');
          let bottomBox = $('#bottomBox')

          let areaTopLeftX = document.getElementById("mapTopLeft")!.getBoundingClientRect().left + window.pageXOffset;
          let areaTopLeftY = document.getElementById("mapTopLeft")!.getBoundingClientRect().top + window.pageYOffset;

          let scaleX = (window.innerWidth - areaTopLeftX - 10) / mapTable.width()!;
          let scaleY = (window.innerHeight - areaTopLeftY - bottomBox.outerHeight(true)! - 10) / mapTable.height()!;
          let scale = Math.min(scaleX, scaleY);

          if (scaleX > scaleY) {
              $('#wrapTile').css('transform-origin', 'top center');
          } else {
              $('#wrapTile').css('transform-origin', 'top left');
          }

          $('#wrapTile').css('transform', `scale(${scale})`);
          $('.tilearea').css('height', mapTable.height()! * scale + 10);
      } catch (e) {
          setTimeout(tile_size, 500);
      }
  });
}

export {};
