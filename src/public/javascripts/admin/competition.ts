declare const competitionId: string;
declare const mailEnable: string | undefined;
interface AdminCompetitionScope extends angular.IScope {competitionId: string; mailEnable: string | undefined; competition?: CompetitionSummary; leagues?: CompetitionLeague[]; go(path: string): void; leagueImage(league: CompetitionLeague): string | undefined}
var app = angular.module("CompetitionAdmin", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("CompetitionAdminController", ['$scope', '$http', function ($scope: AdminCompetitionScope, $http: angular.IHttpService) {
    $scope.competitionId = competitionId
    $scope.mailEnable = mailEnable
    $scope.go = function (path: string) {
        window.location.href = path
    }
    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data;
        $scope.leagues = response.data.leagues;
    })

    $scope.leagueImage = function (league: CompetitionLeague) {
        switch (league.league) {
            case 'LineNL':
                return "LineNL";
            case 'MazeNL':
                return "MazeNL";
            default:
                return league.type;
        }
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
