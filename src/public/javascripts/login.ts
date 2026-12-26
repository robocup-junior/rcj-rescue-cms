interface LoginScope extends angular.IScope {isFailed: boolean; return: boolean; username?: string; password?: string; go(path: string): void; login(): void}
//- -*- tab-width: 2 -*-

var app = angular.module('login', ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);

app.controller('loginController', ['$scope', '$log', '$timeout', '$http', '$translate', function ($scope: LoginScope, $log: angular.ILogService, $timeout: angular.ITimeoutService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    $scope.isFailed = false;
    $scope.return = false;
    var return_path = ""
    var match = location.search.match(/page=(.*?)(&|$)/);
    if (match) {
        return_path = decodeURIComponent(match[1]);
    }
    if(return_path != "") $scope.return = true;  
    $scope.go = function (path: string) {
        window.location.href = path
    }
  $scope.login = function () {
    $http.post("/api/auth/login", {
      username: $scope.username,
      password: $scope.password
    }).then(function (response) {
      window.location.replace('')
    }, function () {
      $scope.isFailed = true;
    })
  }
}])
// Type-only file boundary; the asset builder retains classic-script globals.
export {};
