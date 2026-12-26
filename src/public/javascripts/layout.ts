(function () {
var currentWidth = -1;
$(window).on('load resize', function(){
if (currentWidth == window.innerWidth) {
return;
}
currentWidth = window.innerWidth;
var height = $('.navbar').height();
$('body').css('padding-top',(height ?? 0)+13);
});

let lastTouch = 0;
document.addEventListener('touchend', event => {
const now = window.performance.now();
if (now - lastTouch <= 500) {
event.preventDefault();
}
lastTouch = now;
}, true);


})();
export {};
