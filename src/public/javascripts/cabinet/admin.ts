declare const competitionId:string;
interface TeamListScope extends angular.IScope {competitionId:string;competition?:CompetitionSummary;Rleagues:Record<string,boolean>;leagues:LeagueSummary[];teams:TeamSummary[];refineName:string;refineCode:string;refineRegion:string;list_filter(value:TeamSummary,index:number,array:TeamSummary[]):boolean|number;go(path:string):void;getLeagueName(id:string):string;}
var app = angular.module("CabinetAdmin", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies']);

app.controller("CabinetAdminController", ['$scope', '$http', '$translate', function ($scope: TeamListScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });
    
    $scope.competitionId = competitionId
    $scope.Rleagues = {};

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.getLeagueName = function (id: string){
        return($scope.leagues.find(l => l.id === id)!.name)
    }

    
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data
        for(let l of $scope.leagues){
            $scope.Rleagues[l.id] = false;
        }
        console.log($scope.Rleagues)
        $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data
        })
    })

    $http.get<TeamSummary[]>("/api/competitions/" + competitionId + "/teams").then(function (response) {
        $scope.teams = response.data;
    })

    var showAllLeagues = true;
    $scope.refineName = "";
    $scope.refineCode = "";
    $scope.refineRegion = "";

    $scope.$watch('Rleagues', function (newValue: Record<string,boolean>, oldValue: Record<string,boolean>) {
        showAllLeagues = true
        //console.log(newValue)
        for (let league in newValue) {
            if (newValue.hasOwnProperty(league)) {
                if (newValue[league]) {
                    showAllLeagues = false
                    return
                }
            }
        }
    }, true);

    $scope.list_filter = function (value: TeamSummary, index: number, array: TeamSummary[]) {
        return (showAllLeagues || $scope.Rleagues[value.league])  && (~value.name.indexOf($scope.refineName)) && (~value.teamCode.indexOf($scope.refineCode)) && (~value.country.indexOf($scope.refineRegion))
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
