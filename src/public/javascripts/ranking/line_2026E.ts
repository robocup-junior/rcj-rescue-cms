declare const competitionId:string;declare const leagueId:string;
declare const io:(options:{transports:string[]})=>RankingSocket;
var socket:RankingSocket;


var app = angular.module("LineScore", ['ngTouch','datatables', 'ui.bootstrap', 'ngAnimate', 'pascalprecht.translate', 'ngCookies','ngSanitize']);
app.controller("LineScoreController", ['$scope', '$http', '$sce', '$translate', function ($scope: RankingScope, $http: angular.IHttpService, $sce: angular.ISCEService, $translate: angular.translate.ITranslateService) {
    $scope.competitionId = competitionId

    $scope.showTeam = true;
    $scope.showTime = true;
    $scope.showVictims = true;
    $scope.showLops = true;

    $scope.finalScoreDecimals = 2;
    $scope.normalScoreDecimals = 2;
    $scope.teamWidth = 240;

    $scope.formatNumber = function (value: number|string|null|undefined, decimals: number) {
        if (value == null || value === '') return '';
        if (value === 1) return '1';
        return Number(value).toFixed(decimals);
    }

    $scope.go = function (path) {
        window.location.href = path
    }

    var runListTimer: number|null = null;
    var runListChanged = false;
    $scope.nowR = 4;
    $scope.showFrom = 0;
    $scope.time = 10;
    var inter: number|undefined;
    launchSocketIo()
    getRankInfo()

    $scope.comment = {};
    $scope.comment.bottom = "";
    $translate('admin.print.rankingNote').then((note) => { $scope.comment.bottom = note; });

    const currentLang = $translate.proposedLanguage() || $translate.use();
    $scope.displayLang = currentLang;

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data;
        $scope.league = response.data.leagues.find((l) => l.league == leagueId)!;
        $scope.comment.top = $scope.league.name;
        $translate('line.score.rank').then((rank) => { $scope.comment.top = `[${rank}] ${$scope.league.name}`; });
    })

    function updateTime(){
        $scope.time--;
        if($scope.time == 0){
            if ($scope.showFrom == 0) {
                window.parent.iframeEnd();
                clearInterval(inter);
            } else {
                $scope.showFrom -= 6;
                if ($scope.showFrom < 0) $scope.showFrom = 0;
                $scope.time = 10;
            }
        }
        $scope.$apply();
    }
    
    $scope.startSig = function(){
        inter = setInterval(updateTime, 1000);
    }

    function getRankInfo(callback?: () => void) {
        $http.get<RankingPayload>(`/api/ranking/${competitionId}/${leagueId}`).then(function (response) {
            var rankingInfo = response.data;
            $scope.documentBlock = response.data.documentBlockTitles;
            $scope.ranking = rankingInfo.ranking;
            $scope.runGroups = rankingInfo.runGroups;
            
            $scope.showMode = rankingInfo.modeDetails;
            $scope.showMode.teamCode = $scope.ranking.some(t => t.team.teamCode);

            $scope.maxGameNum = $scope.runGroups.length;
            $scope.updateGameRowSpan();

            if (callback != null && callback.constructor == Function) {
                callback()
            }
            var now = new Date();
            $scope.updateTime = now.toLocaleString();
            if ($scope.ranking.length >= 4) {
                $scope.showFrom = Math.floor(($scope.ranking.length - 4) / 6) * 6 + 3;
            } else {
                $scope.showFrom = 0;
            }
        }, function (response: BrowserHttpError) {
            console.log("Error: " + response.statusText);
            if (response.status == 401) {
                $scope.go(`/home/access_denied`);
            }
        });
    }


    function timerUpdateRunList() {
        if (runListChanged) {
            getRankInfo();
            runListChanged = false;
            runListTimer = setTimeout(timerUpdateRunList, 1000 * 15);
        } else {
            runListTimer = null
        }
    }

    function launchSocketIo() {
        // launch socket.io
        socket = io({
            transports: ['websocket']
        }).connect(window.location.origin)
        socket.on('connect', function () {
            socket.emit('subscribe', `runs/line/${competitionId}`)
        })
        socket.on('changed', function () {
            runListChanged = true;
            if (runListTimer == null) {
                getRankInfo();
                runListChanged = false;
                runListTimer = setTimeout(timerUpdateRunList, 1000 * 15)
            }
        })
    }

    $scope.langContent = function(data: LocalizedText[] & Partial<Record<LocalizedTextKey,object>>, target: LocalizedTextKey){
        data[target] = $sce.trustAsHtml(data.filter( function( value ) {
            return value.language == $scope.displayLang;
        })[0][target]);

        return(data[target]);
    }

    $scope.range = function (n: number) {
        var arr: number[] = [];
        for (var i = 0; i < n; i++) {
            arr.push(i);
        }
        return arr;
    }

    $scope.openRunDetails = function(id: string) {
        if (id) {
            Swal.fire({
                title: ``,
                html: `<iframe src="/line/view/${id}?iframe=true" style="margin-top:10px; border: none; width:100%; height: calc(100vh - 100px);"/>`,
                showCloseButton: true,
                showConfirmButton: false,
                width: '95%'
              })
        }
    }

    $scope.victimImgPath = function(victim: RankedVictim) {
        switch(victim.victimType) {
            case 'LIVE':
                return 'liveVictim.png';
            case 'DEAD':
                return 'deadVictim.png';
            case 'KIT':
                return 'rescueKit.png';
        }
    }

    $scope.evacZoneColor = function(victim) {
        switch(victim.zoneType) {
            case 'GREEN':
                return "#d6ffd6";
            case 'RED':
                return "#ffd6d6";
        }
    }
    $scope.updateGameRowSpan = function () {
        $scope.gameRowSpan =
            $scope.maxGameNum + 1 +
            ($scope.showTime ? 1 : 0) +
            ($scope.showVictims ? 1 : 0) +
            ($scope.showLops ? 1 : 0);
    };
}]);

$(window).on('beforeunload', function () {
    socket.emit('unsubscribe', `runs/line/${competitionId}`);
});

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
