declare const width: number;
declare const length: number;
document.cookie = 'sRotate=0';
function tile_size() {
  $(function () {
    try {
        var tilesize_w = (window.innerWidth - 2 * width) / width;
        var tilesize_h = (window.innerHeight - 180) / length;
        if (tilesize_h > tilesize_w) var tilesize = tilesize_w;
        else var tilesize = tilesize_h;
        $('tile').css('height', tilesize);
        $('tile').css('width', tilesize);
        $('.tile-image').css('height', tilesize);
        $('.tile-image').css('width', tilesize);
        $('.tile-font').css('font-size', tilesize - 10);
        $('.tile-font-1-25').css('font-size', tilesize / 2.5);
        $('.tile-point').css('font-size', tilesize / 2 + "px");
        $('.slot').css('height', tilesize);
        $('.slot').css('width', tilesize);
        $('.chnumtxt').css('font-size', tilesize / 6);
        $('#wrapTile').css('width', (tilesize + 3) * width);
    } catch (e) {
        setTimeout(tile_size, 1000);
    }
  });
}

export {};
