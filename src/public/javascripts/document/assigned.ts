declare const competitionId:string;
interface ReviewScope extends angular.IScope {competitionId:string;mode:string;leagues:LeagueSummary[];trust(html:string):ReturnType<angular.ISCEService['trustAsHtml']>;getLeagueName(lid:string):string;go(path:string):void;getBadgeColor(team:AssignedReviewTeam):string;assigned:{competitonName:string;assignedTeams:Record<string,AssignedReviewTeam[]>};asKeys:string[];goReview(teamId:string):void;isFormOpen(deadline:number):boolean;deadline(deadline:number):string;}
var app = angular.module("AssignedDocuments", ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);
app.controller('AssignedDocumentsController', ['$scope', '$uibModal', '$log', '$http', '$translate', '$sce', function ($scope: ReviewScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {

    $scope.trust = function(html: string){
        return($sce.trustAsHtml(html));
    }

    $scope.competitionId = competitionId;

    $scope.mode = "select";

    $http.get<ReviewScope['assigned']>(`/api/document/${competitionId}/assigned`).then(function (response) {
        $scope.assigned = response.data
        $scope.asKeys = Object.keys($scope.assigned.assignedTeams);
    })

    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data;
    })

    $scope.getLeagueName = function(lid: string) {
        return $scope.leagues.find((l) => l.id == lid)!.name;
    }

    $scope.goReview = function (teamId: string) {
        window.location.href = `/document/review/${teamId}?return=/document/assigned/${competitionId}`;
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

    $scope.isFormOpen = function(deadline: number) {
        const unixTime = new Date().getTime() / 1000;
        return deadline > unixTime;
    }

    $scope.deadline = function(deadline: number){
        let d = new Date(deadline * 1000);
        let options: Intl.DateTimeFormatOptions = { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",timeZoneName:"long" };
        return(new Intl.DateTimeFormat(navigator.language, options).format(d));
    }
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
