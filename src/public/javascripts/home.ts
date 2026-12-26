interface HomeScope extends angular.IScope {go(path: string): void; competitions?: CompetitionSummary[]}
var app = angular.module("Home", ['ngTouch','pascalprecht.translate', 'ngCookies','ngSanitize']);
app.controller("HomeController", ['$scope', '$http', function ($scope: HomeScope, $http: angular.IHttpService) {

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $http.get<CompetitionSummary[]>("/api/competitions").then(function (response) {
        $scope.competitions = response.data
    })
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
