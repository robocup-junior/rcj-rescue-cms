interface LoadingTrack { under: string; route: string; line: string; over: string; }
(function () {
  var loading = document.querySelector<HTMLElement>('.rv-loading')!;
  var tracks: LoadingTrack[] = JSON.parse(loading.dataset.tracks!);
  var index = Number(loading.dataset.track);
  var line = loading.querySelector<SVGElement>('.rv-loading-line')!;
  var under = loading.querySelector<SVGElement>('.rv-loading-under')!;
  var over = loading.querySelector<SVGElement>('.rv-loading-over')!;
  var trail = loading.querySelector<SVGElement>('.rv-loading-trail')!;
  var robot = loading.querySelector<SVGElement>('.rv-loading-robot')!;
  // At the end of a run along the tile, where the robot has faded out: the next tile
  trail.addEventListener('animationiteration', function () {
    index = (index + 1) % tracks.length;
    var track = tracks[index];
    line.setAttribute('d', track.line);
    under.innerHTML = track.under;
    over.innerHTML = track.over;
    trail.setAttribute('d', track.route);
    robot.style.offsetPath = "path('" + track.route + "')";
  });
})();

export {};
