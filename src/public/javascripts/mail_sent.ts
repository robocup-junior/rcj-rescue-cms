declare const competitionId:string,mailEnable:boolean;
interface SentMail {competition:string;mailId:string;time:number;status:number;subject:string;to:string[];team:TeamSummary|null;user:{username:string}|null;timeText?:string;colour?:string}
interface SentScope extends angular.IScope {competitionId:string;competition:CompetitionSummary;Rleagues:Record<string,boolean>;leagueName:Record<string,string>;leagues:LeagueSummary[];STATUSES:number[];statusLabel:Record<number,string>;counts:Record<number,number>;refineStatus:number|null;toggleStatus(status:number):void;limit:number;showMore():void;mailEnable:boolean;loading:boolean;load():void;mails:SentMail[];shown:SentMail[];refineType:string;refineName:string;refineCode:string;refineRegion:string;refineSubject:string;go(path:string):void;open(path:string):void;time(time:number):string;mailView(mail:SentMail):void;statusColour(status:number):string;detail(mail:SentMail):void;list_filter(value:SentMail,index?:number,array?:SentMail[]):number|boolean;trust(html:string):unknown}
var app = angular.module("MailSent", ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);
// Rows of the element not animated in or out: hundreds of them refined at once would be animated
// one by one, slowly, the ones leaving left shown meanwhile
app.directive('noAnimate', ['$animate', function ($animate: {enabled(element:JQuery,enabled:boolean):void}) {
    return {
        restrict: 'A',
        link: function (scope:angular.IScope, element:JQuery) {
            $animate.enabled(element, false);
        }
    };
}]);

app.controller('MailSentController', ['$scope', '$uibModal', '$log', '$http', '$translate', '$sce', function ($scope: SentScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {

    let eventLog_mes: string | undefined;
    $translate('mail.sent.js.eventLog').then(function (val) {
        eventLog_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let event_mes: string | undefined;
    $translate('mail.sent.js.event').then(function (val) {
        event_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let user_mes: string | undefined;
    $translate('mail.sent.js.user').then(function (val) {
        user_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let time_mes: string | undefined;
    $translate('mail.sent.time').then(function (val) {
        time_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let deliveredTo_mes: string | undefined;
    $translate('mail.home.deliveredTo').then(function (val) {
        deliveredTo_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let mail_mes: string | undefined;
    $translate('common.mail').then(function (val) {
        mail_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    $scope.trust = function(html){
        return($sce.trustAsHtml(html));
    }

    $scope.competitionId = competitionId;

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $scope.Rleagues = {};
    $scope.leagueName = {};
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data;
        
        for(let l of $scope.leagues){
            $scope.Rleagues[l.id] = false;
            $scope.leagueName[l.id] = l.name;
        }
    })


    // The states, each with its name and the number of the mails in it, and the one the list is
    // refined to
    $scope.STATUSES = [-1, 0, 1, 2, -2];
    $scope.statusLabel = {};
    for (let s of $scope.STATUSES) {
        $translate('mail.status.' + s).then(function (val) {
            $scope.statusLabel[s] = val;
        }, function (translationId) {
            $scope.statusLabel[s] = translationId;
        });
    }
    $scope.counts = {};
    $scope.refineStatus = null;
    $scope.toggleStatus = function (status) {
        $scope.refineStatus = $scope.refineStatus === status ? null : status;
    }

    // The mails (hundreds of them): what each row shows made once, when they are loaded, not at
    // each digest; the rows shown a page at a time
    const PAGE = 100;
    $scope.limit = PAGE;
    $scope.showMore = function () {
        $scope.limit += PAGE;
    }

    $scope.mailEnable = mailEnable;
    $scope.loading = false;
    $scope.load = function () {
        $scope.loading = true;
        $http.get<SentMail[]>("/api/mail/sent/" + competitionId).then(function (response) {
            // To a team, or to a user of the staff
            $scope.mails = response.data.filter(m=>m.team != null || m.user != null);
            $scope.counts = {};
            for (let m of $scope.mails) {
                m.timeText = $scope.time(m.time);
                m.colour = $scope.statusColour(m.status);
                $scope.counts[m.status] = ($scope.counts[m.status] || 0) + 1;
            }
            applyFilter();
            $scope.loading = false;
        }, function () {
            $scope.loading = false;
        })
    }

    // To the teams, the staff, or both
    $scope.refineType = "all";


    $scope.go = function (path) {
        window.location.href = path
    }

    $scope.open = function (path){
        window.open(path, "_blank");
    }

    // One formatter for every mail: making one is slow
    const timeFormat = new Intl.DateTimeFormat(navigator.language, {year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"});
    $scope.time = function(time){
        return timeFormat.format(time*1000);
    }

    $scope.mailView = function(mail){
        let mailUrl = `/api/mail/sent/${mail.competition}/${mail.mailId}`;
        $http.get<{html:string;plain:string}>(mailUrl).then(function (response) {
            let html = response.data.html;
            let plain = response.data.plain.replace(/\r?\n/g, '<br>');
            Swal.fire({
                html:'<ul class="nav nav-tabs" id="mailType" role="tablist"><li class="nav-item"><a class="nav-link active" id="html-tab" data-toggle="tab" href="#html" role="tab" aria-controls="html" aria-selected="true">HTML</a></li><li class="nav-item"><a class="nav-link" id="plain-tab" data-toggle="tab" href="#plain" role="tab" aria-controls="plain" aria-selected="false">Plain Text</a></li></ul>'+
                '<div class="tab-content" id="mailTypeContent">'+
                    '<div class="tab-pane fade show active" id="html" role="tabpanel" aria-labelledby="html-tab" style="text-align:left;max-height:calc(100vh - 200px);overflow:auto;">' + html +'</div>'+
                    '<div class="tab-pane fade" id="plain" role="tabpanel" aria-labelledby="plain-tab" style="text-align:left;max-height:calc(100vh - 200px);overflow:auto;">' + plain + '</div>'+
                '</div>',
                width: "100%",
                height: "100%",
                showCloseButton: true, 
            })
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        })
        
    }

    $scope.statusColour = function(status){
        switch(status){
            case -2:
              return "#ffadad";
            case -1:
              return "#e2e8f0";
            case 0:
              return "#b2ffff";
            case 1:
              return "#ffffcc";
            case 2:
              return "#ccffe5";
            default:
              return "";
          }
    }

    $scope.detail = function(mail){
        let mailUrl = `/api/mail/event/${mail.competition}/${mail.mailId}`;
        let html = `<div style="max-height:calc(100vh - 200px);overflow:auto;">`;
        html += `<h3>${deliveredTo_mes}</h3><table class='custom'><tbody>`;
        for(let m of mail.to){
            html += `<tr><td>${m}</td></tr>`;
        }
        html += "</tbody></table><br>";
        $http.get<{time:number;user:string;event:string}[]>(mailUrl).then(function (response) {
            html += `<h3>${eventLog_mes}</h3><table class='custom'><thead><tr><th>${time_mes}</th><th>${user_mes}</th><th>${event_mes}</th></tr></thead><tbody>`;
            for(let e of response.data){
                html += `<tr><td>${$scope.time(e.time)}</td><td>${e.user}</td><td>${e.event}</td></tr>`;
            }
                
            html += "</tbody></table></div>";
            Swal.fire({
                html: html,
                width: "100%",
                height: "100%",
                showCloseButton: true, 
            })
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        })
        
    }

    var showAllLeagues = true;
    $scope.refineName = "";
    $scope.refineCode = "";
    $scope.refineRegion = "";
    $scope.refineSubject = "";

    $scope.$watch<Record<string,boolean>>('Rleagues', function (newValue, oldValue) {
        showAllLeagues = true
        for (let league in newValue) {
            if (newValue.hasOwnProperty(league) && newValue[league]) {
                showAllLeagues = false
                break
            }
        }
        applyFilter();
    }, true);

    // The mails shown, refined again only when the refinements (or the mails) change
    function applyFilter() {
        $scope.shown = ($scope.mails || []).filter((m) => $scope.list_filter(m));
        $scope.limit = PAGE;
    }
    $scope.$watchGroup(['refineStatus', 'refineType', 'refineSubject', 'refineName', 'refineCode', 'refineRegion'], applyFilter);

    $scope.list_filter = function (value, index, array) {
        if($scope.refineStatus !== null && value.status != $scope.refineStatus) return false;
        if($scope.refineType == "team" && value.team == null) return false;
        if($scope.refineType == "staff" && value.user == null) return false;
        if(value.team == null){
            // To the staff: of no team, nor league
            return value.user != null && showAllLeagues && (~value.subject.indexOf($scope.refineSubject)) && (~value.user.username.indexOf($scope.refineName)) && $scope.refineCode == "" && $scope.refineRegion == "";
        }
        return (showAllLeagues || $scope.Rleagues[value.team.league]) && (~value.subject.indexOf($scope.refineSubject))  && (~value.team.name.indexOf($scope.refineName)) && (~value.team.teamCode.indexOf($scope.refineCode)) && (~value.team.country.indexOf($scope.refineRegion))
    }

    $scope.load();
}]);


// Type-only file boundary; the asset builder retains classic-script globals.
export {};
