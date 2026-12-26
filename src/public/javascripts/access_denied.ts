interface AccessScope extends angular.IScope {go(path: string): void; back(): void}
var app = angular.module("AD", ['ngTouch','pascalprecht.translate', 'ngCookies']);

app.controller("ADController", ['$scope', '$http', '$translate', function ($scope: AccessScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    $scope.go = function (path: string) {
        window.location.href = path
    }

    // Back to where the visitor came from; with no page to go back to, home.
    $scope.back = function () {
        if (document.referrer && window.history.length > 1) window.history.back();
        else window.location.href = '/home';
    }

}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
