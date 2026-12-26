declare const competitionId:string;
interface DocumentSettings extends CompetitionSummary {documents:{deadline:number;enable:boolean}}
interface DocumentAdminScope extends angular.IScope {competitionId:string;competition:DocumentSettings;defaultDeadline:Date;docSystemEnabled:boolean;leagues:LeagueSummary[];go(path:string):void;set():void;deadlineColour(deadline:Date):string}
var app = angular.module("DocumentsAdmin", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies']);

app.controller("DocumentsAdminController", ['$scope', '$http', '$translate', function ($scope: DocumentAdminScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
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
    
    $scope.competitionId = competitionId

    $scope.go = function (path: string) {
        window.location.href = path
    }
    $http.get<DocumentSettings>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
        $scope.defaultDeadline = new Date(response.data.documents.deadline * 1000);
        $scope.docSystemEnabled = response.data.documents.enable;
    })
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data
    })

    $scope.set = function(){
        let data = {
            documents: {
                enable: $scope.docSystemEnabled,
                deadline: Math.round( $scope.defaultDeadline.getTime() / 1000 )
            }
        }
      
        $http.put("/api/competitions/" + $scope.competitionId, data).then(function (response) {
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

    $scope.deadlineColour = function(deadline: Date){
        let today = new Date();
        let tomorrow = new Date();

        tomorrow.setDate(today.getDate() + 1);

        if(deadline > tomorrow) return '#bcffbc';
        if(deadline > today) return '#ffffc6';
        return '#ffcccc';
    }

    
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
