interface LoadingTrack { under: string; route: string; walls: string; }
(function () {
  var loading = document.querySelector<HTMLElement>('.rv-loading')!;
  var tracks: LoadingTrack[] = JSON.parse(loading.dataset.tracks!);
  var index = Number(loading.dataset.track);
  var under = loading.querySelector<SVGElement>('.rv-loading-under')!;
  var route = loading.querySelector<SVGElement>('.rv-loading-route')!;
  var walls = loading.querySelector<SVGElement>('.rv-loading-walls')!;
  var trail = loading.querySelector<SVGElement>('.rv-loading-trail')!;
  var robot = loading.querySelector<SVGElement>('.rv-loading-robot')!;
  // At the end of a drive through the maze, where the robot has faded out: the next maze
  trail.addEventListener('animationiteration', function () {
    index = (index + 1) % tracks.length;
    var track = tracks[index];
    under.innerHTML = track.under;
    route.setAttribute('d', track.route);
    walls.setAttribute('d', track.walls);
    trail.setAttribute('d', track.route);
    robot.style.offsetPath = "path('" + track.route + "')";
  });
})();

export {};
