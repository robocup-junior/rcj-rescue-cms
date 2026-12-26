declare const competitionId:string;
interface ReviewScope extends angular.IScope {competitionId:string;mode:string;leagues:LeagueSummary[];trust(html:string):ReturnType<angular.ISCEService['trustAsHtml']>;getLeagueName(lid:string):string;go(path:string):void;getBadgeColor(team:AssignedReviewTeam):string;reviewStatus:{competitonName:string;reviewStatus:{userId:string;userName:string;assignedTeams:Record<string,AssignedReviewTeam[]>}[]};goReviewed(teamId:string):void;sendReminder():void;}
var app = angular.module("ReviewStatus", ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);
app.controller('ReviewStatusController', ['$scope', '$uibModal', '$log', '$http', '$translate', '$sce', function ($scope: ReviewScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {

    $scope.trust = function(html: string){
        return($sce.trustAsHtml(html));
    }

    $scope.competitionId = competitionId;

    $scope.mode = "select";

    $http.get<ReviewScope['reviewStatus']>(`/api/document/${competitionId}/reviewStatus`).then(function (response) {
        $scope.reviewStatus = response.data
    })

    $http.get<LeagueSummary[]>("/api/teams/leagues/all/" + competitionId).then(function (response) {
        $scope.leagues = response.data;
    });

    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data;
    })

    $scope.getLeagueName = function(lid: string) {
        return $scope.leagues.find((l) => l.id == lid)!.name;
    }

    $scope.goReviewed = function (teamId: string) {
        window.location.href = `/document/reviewed/${teamId}?return=/admin/${competitionId}/documents/reviewStatus`;
    }

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.getBadgeColor = function (team: AssignedReviewTeam) {
        let assignedNum = team.assienedQuestionsNum;
        let answeredNum = team.answeredQuestionsNum;

        if (assignedNum == answeredNum) {
            return "badge-success";
        }
        if (answeredNum == 0) {
            return "badge-danger";
        }
        return "badge-warning";
    }

    $scope.sendReminder = function () {
        $http.get(`/api/document/${competitionId}/reviewStatus?sendReminder=true`).then(function (response) {
            Swal({
                type: 'success',
                title: "Remindered!",
                html: "The reminder email was sent successfully."
            })
        }, function (error: BrowserHttpError) {
            Swal({
                type: 'error',
                title: "ERROR",
                html: error.data.msg
            })
        })
    }

}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
