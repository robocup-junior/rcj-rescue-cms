declare const competitionId:string;
declare const leagueId:string;
interface ChallengeScore {_id:string;score:number;team?:TeamSummary}
interface ChallengeScope extends angular.IScope {competitionId:string;competition?:CompetitionSummary;teams:ChallengeScore[];update(id:string):void;go(path:string):void}
var app = angular.module("TCScoring", ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);
app.controller('TCScoringController', ['$scope', '$uibModal', '$log', '$http', '$translate', function ($scope: ChallengeScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    let saved_mes: string | undefined;
    $translate('document.saved').then(function (val) {
        saved_mes = val;
    }, function (translationId) {
    // = translationId;
    });


    $scope.competitionId = competitionId;
    updateTeamList();

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    function updateTeamList() {
        $http.get<ChallengeScore[]>(`/api/technicalChallenge/${competitionId}/${leagueId}`).then(function (response) {
            $scope.teams = response.data;
        })
    }

    $scope.update = function (id: string) {
        let data = $scope.teams.find(t => t._id == id);
        $http.put(`/api/technicalChallenge/${id}`, {score: data!.score}).then(function (response) {
            Toast.fire({
                type: 'success',
                title: saved_mes
            })
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        });
    }

    $scope.go = function (path: string) {
        window.location.href = path
    }
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
