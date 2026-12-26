declare const competitionId:string;
declare const sigId:string;declare const grpId:string;
interface MonitorScope extends angular.IScope {selectfield:NamedRecord[];num:number;vet:number;leagues:LeagueSummary[];fields:NamedRecord[];showSignage:boolean;signageSrc():string;getIframeSrc(field:NamedRecord):string;range(n:number):number[];go(path:string):void}
var app = angular.module('ddApp', ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);
var scp;

// function referenced by the drop target
app.controller('ddController', ['$scope', '$uibModal', '$log', '$timeout', '$http', '$cookies', function ($scope: MonitorScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $timeout: angular.ITimeoutService, $http: angular.IHttpService, $cookies: angular.cookies.ICookiesService) {

    $scope.signageSrc = function(){
        return "/signage/display/" + sigId + "/" + grpId + "/" + competitionId;
    }
    $scope.selectfield = [];

    $scope.vet = 1;

    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data
    })

    function getLeagueType(leagueId: string) {
        return $scope.leagues.find(l => l.id == leagueId)!.type;
    }

    $http.get<NamedRecord[]>("/api/competitions/" + competitionId +
        "/fields").then(function (response) {
        $scope.fields = response.data
    })

    $scope.getIframeSrc = function (field: NamedRecord) {
        return `/signage/field/${competitionId}/${field._id}?league=${new URL(window.location.href).searchParams.get('league') || 'all'}`;
    };

    $scope.range = function (n: number) {
        var arr: number[] = [];
        for (var i = 0; i < n; i++) {
            arr.push(i);
        }
        return arr;
    }

    $scope.go = function (path: string) {
        window.open(path)
    }

    function getGameList(league: string, fieldId: string, status: number) {
        let xhr = new XMLHttpRequest();
        xhr.open("GET", `/api/runs/${league}/find/${competitionId}/${fieldId}/${status}`, false);
        xhr.send();
        let json: ScheduledGame[] = JSON.parse(xhr.response);
        json.map((j) => {
            j.league = league;
        })
        return json;
    }

    function getFieldOpen(field: NamedRecord) {
        let league = new URL(window.location.href).searchParams.get('league') || 'all'
        if (league == 'line') {
            let gameList = getGameList('line', field._id, 2);
            gameList.concat(getGameList('line', field._id, 3));
            return gameList.length;
        } else if (league == 'maze') {
            let gameList = getGameList('maze', field._id, 2);
            gameList.concat(getGameList('maze', field._id, 3));
            return gameList.length;
        } else {
            // Get all games for both line and maze
            let gameList = getGameList('line', field._id, 2);
            gameList = gameList.concat(getGameList('maze', field._id, 2));
            gameList = gameList.concat(getGameList('line', field._id, 3));
            gameList = gameList.concat(getGameList('maze', field._id, 3));
            return gameList.length;
        }
    }

    function check_selected_field() {
        let inProgressGames = 0;
        for (let i = 0; i < $scope.num; i++) {
            if (!$scope.selectfield[i]) return;
            inProgressGames += getFieldOpen($scope.selectfield[i]);
            if (inProgressGames != 0) break;
        }
        if (inProgressGames == 0 && sigId && grpId) {
            setTimeout(function () {
                $scope.showSignage = true;
                $scope.$apply();
            }, 5000);
        } else {
            $scope.showSignage = false;
            $scope.$apply();
        }
    }

    setInterval(check_selected_field, 10000);
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
