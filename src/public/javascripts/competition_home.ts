declare const competitionId: string;
declare const loggedIn: boolean;
declare function cheet(keys: string, callback: () => void): void;
interface CompetitionScope extends angular.IScope {secretCommand: boolean; competition?: CompetitionSummary; signs?: SignageSummary[]; leagues?: LeagueSummary[]; go(path: string): void; goLeaguePage(league: LeagueSummary): void; leagueImage(league: LeagueSummary): string}
var app = angular.module("CompetitionHome", ['ngTouch','pascalprecht.translate', 'ngCookies','ngSanitize']);
const SUPPORTED_LEAGUE_TYPES = ['line', 'maze', 'simulation'];
app.controller("CompetitionHomeController", ['$scope', '$http', '$translate', function ($scope: CompetitionScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    $scope.secretCommand = false;
    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })
    // Signage is only listed for logged-in users
    if (loggedIn) {
        $http.get<SignageSummary[]>("/api/signage").then(function (response) {
            $scope.signs = response.data
        })
    }

    $http.get<LeagueSummary[]>("/api/teams/leagues/all/" + competitionId).then(function (response) {
        $scope.leagues = response.data.filter(l => SUPPORTED_LEAGUE_TYPES.includes(l.type));
    });

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.goLeaguePage = function (league: LeagueSummary) {
        let path = `/${league.type}/${competitionId}/${league.id}`
        window.location.href = path
    }

    $scope.leagueImage = function (league: LeagueSummary) {
        switch (league.id) {
            case 'LineNL':
                return "LineNL";
            case 'MazeNL':
                return "MazeNL";
            default:
                return league.type;
        }
    }

    cheet('↑ ↑ ↓ ↓ ← → ← → b a', function () {
        $scope.secretCommand = !$scope.secretCommand;
        $scope.$apply();
    });

}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
