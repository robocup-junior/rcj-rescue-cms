declare const Swal: typeof import('sweetalert2').default;
interface AuthErrorScope extends angular.IScope {go(path: string): void}
var app = angular.module("authError", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies']);

app.controller("authErrorController", ['$scope', '$http', '$translate', function ($scope: AuthErrorScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    $scope.go = function (path: string) {
        window.location.href = path
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
